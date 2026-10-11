import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format, startOfQuarter, endOfQuarter, differenceInHours } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';

export interface QuarterSelection {
  year: number;
  quarter: 1 | 2 | 3 | 4;
}

export const getQuarterRange = ({ year, quarter }: QuarterSelection) => {
  const refDate = new Date(year, (quarter - 1) * 3, 1);
  return {
    start: startOfQuarter(refDate),
    end: endOfQuarter(refDate),
  };
};

const formatHours = (hours: number): string => {
  if (!isFinite(hours) || hours <= 0) return 'N/A';
  if (hours < 48) return `${hours.toFixed(1)} hrs`;
  return `${(hours / 24).toFixed(1)} days`;
};

const COLORS = {
  primary: [45, 122, 109] as [number, number, number],
  navy: [30, 58, 95] as [number, number, number],
  light: [245, 247, 250] as [number, number, number],
  danger: [220, 38, 38] as [number, number, number],
  success: [22, 163, 74] as [number, number, number],
};

export const generateODPCQuarterlyReport = async (selection: QuarterSelection) => {
  const { start, end } = getQuarterRange(selection);
  const startISO = start.toISOString();
  const endISO = end.toISOString();

  const logCtx = {
    report: 'ODPC_Quarterly',
    year: selection.year,
    quarter: selection.quarter,
    range: { start: startISO, end: endISO },
    startedAt: new Date().toISOString(),
  };
  console.info('[ODPC] Generating report', logCtx);

  // Server-side diagnostics: ask the edge function to verify RLS access using the caller's JWT.
  // This surfaces the exact failing query/policy in Edge Function logs when the report can't load.
  try {
    const { data: diag, error: diagErr } = await supabase.functions.invoke('odpc-report-diagnostics', {
      body: { startISO, endISO },
    });
    if (diagErr) {
      console.warn('[ODPC] Diagnostics call failed', diagErr);
    } else {
      console.info('[ODPC] Diagnostics result', diag);
      if (diag && diag.ok === false) {
        const failing = (diag.checks || []).filter((c: { ok: boolean }) => !c.ok);
        const detail = failing.map((c: { name: string; error?: { message?: string; code?: string } }) =>
          `${c.name}: ${c.error?.code ?? '?'} ${c.error?.message ?? ''}`
        ).join(' | ');
        throw new Error(`RLS / permission failure detected: ${detail || 'see Edge Function logs'}`);
      }
    }
  } catch (e) {
    console.error('[ODPC] Pre-flight diagnostics threw', e);
    // Re-throw only if it's our explicit RLS failure; otherwise continue and let the queries below report.
    if (e instanceof Error && e.message.startsWith('RLS / permission failure')) throw e;
  }

  // Fetch complaints + DSARs in range
  const [complaintsRes, dsarRes] = await Promise.all([
    supabase
      .from('complaints')
      .select('*')
      .gte('created_at', startISO)
      .lte('created_at', endISO),
    supabase
      .from('dsar_requests')
      .select('*')
      .gte('created_at', startISO)
      .lte('created_at', endISO),
  ]);

  if (complaintsRes.error) {
    console.error('[ODPC] complaints query failed', { ...logCtx, error: complaintsRes.error });
    throw complaintsRes.error;
  }
  if (dsarRes.error) {
    console.error('[ODPC] dsar query failed', { ...logCtx, error: dsarRes.error });
    throw dsarRes.error;
  }
  console.info('[ODPC] Data fetched', {
    ...logCtx,
    complaints: complaintsRes.data?.length ?? 0,
    dsars: dsarRes.data?.length ?? 0,
  });

  const complaints = complaintsRes.data || [];
  const dsars = dsarRes.data || [];

  // ---- Complaint metrics
  const totalComplaints = complaints.length;
  const byStatus = {
    pending: complaints.filter(c => c.status === 'pending').length,
    reviewing: complaints.filter(c => c.status === 'reviewing').length,
    resolved: complaints.filter(c => c.status === 'resolved').length,
    rejected: complaints.filter(c => c.status === 'rejected').length,
  };
  const byPriority = {
    urgent: complaints.filter(c => c.priority === 'urgent').length,
    high: complaints.filter(c => c.priority === 'high').length,
    medium: complaints.filter(c => c.priority === 'medium').length,
    low: complaints.filter(c => c.priority === 'low').length,
  };

  // Category breakdown
  const categoryMap = new Map<string, number>();
  complaints.forEach(c => {
    categoryMap.set(c.category, (categoryMap.get(c.category) || 0) + 1);
  });
  const categoryRows = Array.from(categoryMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([cat, count]) => [cat, count.toString(), `${((count / Math.max(totalComplaints, 1)) * 100).toFixed(1)}%`]);

  // Resolution times (resolved complaints only)
  const resolvedComplaints = complaints.filter(c => c.status === 'resolved');
  const resolutionTimes = resolvedComplaints.map(c =>
    differenceInHours(new Date(c.updated_at), new Date(c.created_at))
  );
  const avgResolution = resolutionTimes.length
    ? resolutionTimes.reduce((a, b) => a + b, 0) / resolutionTimes.length
    : 0;
  const minResolution = resolutionTimes.length ? Math.min(...resolutionTimes) : 0;
  const maxResolution = resolutionTimes.length ? Math.max(...resolutionTimes) : 0;

  // SLA compliance (14-day deadline for complaints)
  const now = new Date();
  const complaintsWithDeadline = complaints.filter(c => c.deadline_at);
  const breached = complaintsWithDeadline.filter(c => {
    const deadline = new Date(c.deadline_at!);
    if (c.status === 'resolved' || c.status === 'rejected') {
      return new Date(c.updated_at) > deadline;
    }
    return now > deadline;
  });
  const onTime = complaintsWithDeadline.length - breached.length;
  const slaRate = complaintsWithDeadline.length
    ? ((onTime / complaintsWithDeadline.length) * 100).toFixed(1)
    : 'N/A';

  // ---- DSAR metrics (30-day deadline)
  const dsarTotal = dsars.length;
  const dsarByStatus = {
    pending: dsars.filter(d => d.status === 'pending').length,
    in_progress: dsars.filter(d => d.status === 'in_progress').length,
    completed: dsars.filter(d => d.status === 'completed').length,
    rejected: dsars.filter(d => d.status === 'rejected').length,
  };
  const dsarByType = new Map<string, number>();
  dsars.forEach(d => {
    dsarByType.set(d.request_type, (dsarByType.get(d.request_type) || 0) + 1);
  });
  const dsarBreached = dsars.filter(d => {
    if (!d.deadline_at) return false;
    const deadline = new Date(d.deadline_at);
    if (d.status === 'completed' || d.status === 'rejected') {
      return d.processed_at ? new Date(d.processed_at) > deadline : false;
    }
    return now > deadline;
  }).length;
  const dsarSlaRate = dsarTotal
    ? (((dsarTotal - dsarBreached) / dsarTotal) * 100).toFixed(1)
    : 'N/A';

  // ============ PDF Build ============
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.width;

  // Cover header band
  doc.setFillColor(...COLORS.navy);
  doc.rect(0, 0, pageWidth, 32, 'F');
  doc.setTextColor(255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('Nyamira National Polytechnic', 14, 13);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.text('ODPC Quarterly Compliance Report', 14, 20);
  doc.setFontSize(9);
  doc.text('Kenya Data Protection Act, 2019', 14, 26);

  doc.setTextColor(0);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(`Q${selection.quarter} ${selection.year}`, 14, 44);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    `Reporting Period: ${format(start, 'PP')} – ${format(end, 'PP')}`,
    14,
    51
  );
  doc.text(`Generated: ${format(new Date(), 'PPpp')}`, 14, 57);

  // Section 1: Executive Summary
  let y = 68;
  doc.setFillColor(...COLORS.primary);
  doc.rect(14, y - 5, pageWidth - 28, 7, 'F');
  doc.setTextColor(255);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('1. Executive Summary', 16, y);
  doc.setTextColor(0);

  autoTable(doc, {
    startY: y + 5,
    head: [['Metric', 'Value']],
    body: [
      ['Total complaints received', totalComplaints.toString()],
      ['Complaints resolved', byStatus.resolved.toString()],
      ['Complaints pending/in review', (byStatus.pending + byStatus.reviewing).toString()],
      ['Complaint SLA compliance (14 days)', typeof slaRate === 'string' ? `${slaRate}${slaRate !== 'N/A' ? '%' : ''}` : slaRate],
      ['Total DSAR requests', dsarTotal.toString()],
      ['DSARs completed', dsarByStatus.completed.toString()],
      ['DSAR SLA compliance (statutory deadline per request type)', typeof dsarSlaRate === 'string' ? `${dsarSlaRate}${dsarSlaRate !== 'N/A' ? '%' : ''}` : dsarSlaRate],
      ['Average complaint resolution time', formatHours(avgResolution)],
    ],
    styles: { fontSize: 9, cellPadding: 2.5 },
    headStyles: { fillColor: COLORS.navy, textColor: 255 },
    alternateRowStyles: { fillColor: COLORS.light },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
  });

  // Section 2: Complaint Status Breakdown
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 10;
  doc.setFillColor(...COLORS.primary);
  doc.rect(14, y - 5, pageWidth - 28, 7, 'F');
  doc.setTextColor(255);
  doc.setFont('helvetica', 'bold');
  doc.text('2. Complaint Status & Priority', 16, y);
  doc.setTextColor(0);

  autoTable(doc, {
    startY: y + 5,
    head: [['Status', 'Count', 'Priority', 'Count']],
    body: [
      ['Pending', byStatus.pending.toString(), 'Urgent', byPriority.urgent.toString()],
      ['Reviewing', byStatus.reviewing.toString(), 'High', byPriority.high.toString()],
      ['Resolved', byStatus.resolved.toString(), 'Medium', byPriority.medium.toString()],
      ['Rejected', byStatus.rejected.toString(), 'Low', byPriority.low.toString()],
    ],
    styles: { fontSize: 9, cellPadding: 2.5 },
    headStyles: { fillColor: COLORS.navy, textColor: 255 },
    alternateRowStyles: { fillColor: COLORS.light },
  });

  // Section 3: Categories
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 10;
  doc.setFillColor(...COLORS.primary);
  doc.rect(14, y - 5, pageWidth - 28, 7, 'F');
  doc.setTextColor(255);
  doc.setFont('helvetica', 'bold');
  doc.text('3. Complaint Categories', 16, y);
  doc.setTextColor(0);

  autoTable(doc, {
    startY: y + 5,
    head: [['Category', 'Count', 'Share']],
    body: categoryRows.length ? categoryRows : [['No complaints in period', '0', '0%']],
    styles: { fontSize: 9, cellPadding: 2.5 },
    headStyles: { fillColor: COLORS.navy, textColor: 255 },
    alternateRowStyles: { fillColor: COLORS.light },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
  });

  // Section 4: Resolution times
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 10;
  if (y > 240) { doc.addPage(); y = 20; }
  doc.setFillColor(...COLORS.primary);
  doc.rect(14, y - 5, pageWidth - 28, 7, 'F');
  doc.setTextColor(255);
  doc.setFont('helvetica', 'bold');
  doc.text('4. Resolution Times (Resolved Complaints)', 16, y);
  doc.setTextColor(0);

  autoTable(doc, {
    startY: y + 5,
    head: [['Metric', 'Value']],
    body: [
      ['Resolved complaints in period', resolvedComplaints.length.toString()],
      ['Average resolution time', formatHours(avgResolution)],
      ['Fastest resolution', formatHours(minResolution)],
      ['Slowest resolution', formatHours(maxResolution)],
    ],
    styles: { fontSize: 9, cellPadding: 2.5 },
    headStyles: { fillColor: COLORS.navy, textColor: 255 },
    alternateRowStyles: { fillColor: COLORS.light },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
  });

  // Section 5: SLA Compliance
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 10;
  if (y > 230) { doc.addPage(); y = 20; }
  doc.setFillColor(...COLORS.primary);
  doc.rect(14, y - 5, pageWidth - 28, 7, 'F');
  doc.setTextColor(255);
  doc.setFont('helvetica', 'bold');
  doc.text('5. SLA Compliance (Kenya DPA 2019)', 16, y);
  doc.setTextColor(0);

  autoTable(doc, {
    startY: y + 5,
    head: [['Request Type', 'Total', 'On Time', 'Breached', 'Compliance Rate']],
    body: [
      [
        'Complaints (14-day SLA)',
        complaintsWithDeadline.length.toString(),
        onTime.toString(),
        breached.length.toString(),
        typeof slaRate === 'string' && slaRate !== 'N/A' ? `${slaRate}%` : 'N/A',
      ],
      [
        'DSAR Requests (30-day SLA)',
        dsarTotal.toString(),
        (dsarTotal - dsarBreached).toString(),
        dsarBreached.toString(),
        typeof dsarSlaRate === 'string' && dsarSlaRate !== 'N/A' ? `${dsarSlaRate}%` : 'N/A',
      ],
    ],
    styles: { fontSize: 9, cellPadding: 2.5 },
    headStyles: { fillColor: COLORS.navy, textColor: 255 },
    alternateRowStyles: { fillColor: COLORS.light },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right', textColor: COLORS.success },
      3: { halign: 'right', textColor: COLORS.danger },
      4: { halign: 'right', fontStyle: 'bold' },
    },
  });

  // Section 6: DSAR breakdown
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 10;
  if (y > 230) { doc.addPage(); y = 20; }
  doc.setFillColor(...COLORS.primary);
  doc.rect(14, y - 5, pageWidth - 28, 7, 'F');
  doc.setTextColor(255);
  doc.setFont('helvetica', 'bold');
  doc.text('6. DSAR Requests by Type', 16, y);
  doc.setTextColor(0);

  const dsarTypeRows = Array.from(dsarByType.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([type, count]) => [
      type.charAt(0).toUpperCase() + type.slice(1),
      count.toString(),
      `${((count / Math.max(dsarTotal, 1)) * 100).toFixed(1)}%`,
    ]);

  autoTable(doc, {
    startY: y + 5,
    head: [['Request Type', 'Count', 'Share']],
    body: dsarTypeRows.length ? dsarTypeRows : [['No DSARs in period', '0', '0%']],
    styles: { fontSize: 9, cellPadding: 2.5 },
    headStyles: { fillColor: COLORS.navy, textColor: 255 },
    alternateRowStyles: { fillColor: COLORS.light },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
  });

  // Footer with page numbers + DPO contact
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(120);
    doc.text(
      `DPO: dpo@nyamirapoly.ac.ke  |  Confidential — for ODPC submission`,
      14,
      doc.internal.pageSize.height - 10
    );
    doc.text(
      `Page ${i} of ${pageCount}`,
      pageWidth - 14,
      doc.internal.pageSize.height - 10,
      { align: 'right' }
    );
  }

  doc.save(`ODPC_Q${selection.quarter}_${selection.year}_Compliance_Report.pdf`);
};
