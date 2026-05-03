import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Complaint } from '@/types/complaint';
import { format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';

export const exportToCSV = (complaints: Complaint[], filename: string = 'complaints') => {
  const headers = [
    'ID',
    'Date Submitted',
    'Complainant Name',
    'Complainant Type',
    'Email',
    'Phone',
    'Department/ID',
    'Category',
    'Data Controller',
    'Date of Incident',
    'Status',
    'Description',
  ];

  const rows = complaints.map(c => [
    c.id,
    format(new Date(c.createdAt), 'yyyy-MM-dd HH:mm'),
    c.complainantName,
    c.complainantType || 'N/A',
    c.complainantEmail,
    c.complainantPhone,
    c.department || c.complainantId || 'N/A',
    c.category,
    c.dataController,
    format(new Date(c.dateOfIncident), 'yyyy-MM-dd'),
    c.status,
    `"${c.description.replace(/"/g, '""')}"`, // Escape quotes in description
  ]);

  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}_${format(new Date(), 'yyyy-MM-dd')}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const exportToPDF = (complaints: Complaint[], filename: string = 'complaints') => {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  // Header
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('Nyamira National Polytechnic', 14, 15);
  
  doc.setFontSize(14);
  doc.text('Data Protection Complaints Report', 14, 23);
  
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Generated: ${format(new Date(), 'PPpp')}`, 14, 30);
  doc.text(`Total Complaints: ${complaints.length}`, 14, 36);

  // Summary statistics
  const pending = complaints.filter(c => c.status === 'pending').length;
  const reviewing = complaints.filter(c => c.status === 'reviewing').length;
  const resolved = complaints.filter(c => c.status === 'resolved').length;
  const rejected = complaints.filter(c => c.status === 'rejected').length;

  doc.text(`Status Summary: Pending (${pending}) | Reviewing (${reviewing}) | Resolved (${resolved}) | Rejected (${rejected})`, 14, 42);

  // Table data
  const tableData = complaints.map(c => [
    c.id.substring(0, 8) + '...',
    format(new Date(c.createdAt), 'dd/MM/yyyy'),
    c.complainantName.substring(0, 20),
    c.complainantType || 'N/A',
    c.category.substring(0, 25),
    c.dataController.substring(0, 20),
    format(new Date(c.dateOfIncident), 'dd/MM/yyyy'),
    c.status.charAt(0).toUpperCase() + c.status.slice(1),
  ]);

  autoTable(doc, {
    startY: 48,
    head: [[
      'Ref ID',
      'Submitted',
      'Complainant',
      'Type',
      'Category',
      'Data Controller',
      'Incident Date',
      'Status',
    ]],
    body: tableData,
    styles: {
      fontSize: 8,
      cellPadding: 2,
    },
    headStyles: {
      fillColor: [59, 130, 246], // Blue
      textColor: 255,
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [245, 247, 250],
    },
    columnStyles: {
      0: { cellWidth: 22 },
      1: { cellWidth: 22 },
      2: { cellWidth: 35 },
      3: { cellWidth: 20 },
      4: { cellWidth: 45 },
      5: { cellWidth: 35 },
      6: { cellWidth: 25 },
      7: { cellWidth: 20 },
    },
  });

  // Footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.text(
      `Page ${i} of ${pageCount} | Report for Office of Data Protection Commissioner (ODPC) Kenya`,
      14,
      doc.internal.pageSize.height - 10
    );
  }

  doc.save(`${filename}_${format(new Date(), 'yyyy-MM-dd')}.pdf`);
};

export const exportSingleComplaintToPDF = (complaint: Complaint) => {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  // Header
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('Nyamira National Polytechnic', 14, 20);
  
  doc.setFontSize(14);
  doc.text('Data Protection Complaint Report', 14, 28);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Report Generated: ${format(new Date(), 'PPpp')}`, 14, 36);

  // Complaint Reference
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(`Reference: ${complaint.id}`, 14, 48);

  // Details table
  const details = [
    ['Status', complaint.status.charAt(0).toUpperCase() + complaint.status.slice(1)],
    ['Date Submitted', format(new Date(complaint.createdAt), 'PPpp')],
    ['Last Updated', format(new Date(complaint.updatedAt), 'PPpp')],
    ['', ''],
    ['Complainant Name', complaint.complainantName],
    ['Complainant Type', complaint.complainantType || 'Not specified'],
    ['Email', complaint.complainantEmail],
    ['Phone', complaint.complainantPhone],
    ['Department/ID', complaint.department || complaint.complainantId || 'N/A'],
    ['', ''],
    ['Category', complaint.category],
    ['Data Controller/Processor', complaint.dataController],
    ['Date of Incident', format(new Date(complaint.dateOfIncident), 'PPP')],
  ];

  autoTable(doc, {
    startY: 54,
    body: details,
    theme: 'plain',
    styles: {
      fontSize: 10,
      cellPadding: 3,
    },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 50 },
      1: { cellWidth: 130 },
    },
  });

  // Description section
  const finalY = (doc as any).lastAutoTable.finalY || 120;
  
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Description of Complaint:', 14, finalY + 10);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  
  const splitDescription = doc.splitTextToSize(complaint.description, 180);
  doc.text(splitDescription, 14, finalY + 18);

  // Admin notes if present
  if (complaint.adminNotes) {
    const descEndY = finalY + 18 + (splitDescription.length * 5);
    
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('DPO Notes:', 14, descEndY + 10);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    const splitNotes = doc.splitTextToSize(complaint.adminNotes, 180);
    doc.text(splitNotes, 14, descEndY + 18);
  }

  // Footer
  doc.setFontSize(8);
  doc.text(
    'This report is prepared in compliance with the Kenya Data Protection Act 2019 for submission to ODPC.',
    14,
    doc.internal.pageSize.height - 10
  );

  doc.save(`complaint_${complaint.id.substring(0, 8)}_${format(new Date(), 'yyyy-MM-dd')}.pdf`);
};

export const exportAuditLogToCSV = async () => {
  const { data, error } = await supabase
    .from('activity_log')
    .select('*')
    .order('created_at', { ascending: false });

  if (error || !data) {
    throw new Error('Failed to fetch audit log');
  }

  const headers = ['Timestamp', 'Entity Type', 'Entity ID', 'Action', 'Actor Email', 'Old Value', 'New Value'];
  const rows = data.map(entry => [
    format(new Date(entry.created_at), 'yyyy-MM-dd HH:mm:ss'),
    entry.entity_type,
    entry.entity_id,
    entry.action,
    entry.actor_email || 'System',
    entry.old_value || '',
    entry.new_value || '',
  ]);

  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `audit_log_${format(new Date(), 'yyyy-MM-dd')}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const exportAuditLogToPDF = async () => {
  const { data, error } = await supabase
    .from('activity_log')
    .select('*')
    .order('created_at', { ascending: false });

  if (error || !data) {
    throw new Error('Failed to fetch audit log');
  }

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('Nyamira National Polytechnic', 14, 15);
  doc.setFontSize(14);
  doc.text('Audit Trail Report', 14, 23);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Generated: ${format(new Date(), 'PPpp')}`, 14, 30);
  doc.text(`Total Entries: ${data.length}`, 14, 36);

  const tableData = data.map(entry => [
    format(new Date(entry.created_at), 'dd/MM/yyyy HH:mm'),
    entry.entity_type,
    entry.entity_id.substring(0, 8) + '...',
    entry.action.replace(/_/g, ' '),
    entry.actor_email || 'System',
    (entry.old_value || '-').substring(0, 30),
    (entry.new_value || '-').substring(0, 30),
  ]);

  autoTable(doc, {
    startY: 42,
    head: [['Timestamp', 'Entity', 'Ref ID', 'Action', 'Actor', 'Old Value', 'New Value']],
    body: tableData,
    styles: { fontSize: 7, cellPadding: 2 },
    headStyles: { fillColor: [59, 130, 246], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [245, 247, 250] },
  });

  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.text(`Page ${i} of ${pageCount} | Audit Trail - ODPC Compliance`, 14, doc.internal.pageSize.height - 10);
  }

  doc.save(`audit_log_${format(new Date(), 'yyyy-MM-dd')}.pdf`);
};

// =====================================================================
// Consent records exports
// =====================================================================

const fetchConsents = async () => {
  const { data, error } = await supabase
    .from('consent_records')
    .select('*')
    .order('granted_at', { ascending: false });
  if (error || !data) throw new Error('Failed to fetch consent records');
  return data;
};

const triggerDownload = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const exportConsentsToCSV = async () => {
  const data = await fetchConsents();
  const headers = [
    'ID','Granted At','Full Name','ID Number','Email','Phone','Role','Department',
    'Purposes','Legal Basis','Capture Method','Language','Status','Withdrawn At','Withdrawal Reason',
  ];
  const rows = data.map((r: any) => [
    r.id,
    format(new Date(r.granted_at), 'yyyy-MM-dd HH:mm'),
    r.full_name, r.id_number || '', r.email || '', r.phone || '',
    r.subject_role, r.department || '',
    (r.purposes || []).join('; '),
    r.legal_basis, r.capture_method, r.language, r.status,
    r.withdrawn_at ? format(new Date(r.withdrawn_at), 'yyyy-MM-dd HH:mm') : '',
    r.withdrawal_reason || '',
  ]);
  const csv = [headers, ...rows]
    .map(row => row.map(c => `"${String(c).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  triggerDownload(
    new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
    `consent_records_${format(new Date(), 'yyyy-MM-dd')}.csv`,
  );
};

export const exportConsentsToPDF = async () => {
  const data = await fetchConsents();
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFontSize(18); doc.setFont('helvetica', 'bold');
  doc.text('Nyamira National Polytechnic', 14, 15);
  doc.setFontSize(14); doc.text('Signed Consent Register', 14, 23);
  doc.setFontSize(10); doc.setFont('helvetica', 'normal');
  doc.text(`Generated: ${format(new Date(), 'PPpp')}`, 14, 30);
  doc.text(`Total Consents: ${data.length}  |  Active: ${data.filter((d: any) => d.status === 'active').length}  |  Withdrawn: ${data.filter((d: any) => d.status === 'withdrawn').length}`, 14, 36);

  autoTable(doc, {
    startY: 42,
    head: [['Granted', 'Name', 'Role', 'Email', 'Purposes', 'Method', 'Status', 'Withdrawn']],
    body: data.map((r: any) => [
      format(new Date(r.granted_at), 'dd/MM/yyyy'),
      r.full_name.substring(0, 25),
      r.subject_role,
      (r.email || '—').substring(0, 25),
      (r.purposes || []).join(', ').substring(0, 35),
      r.capture_method.replace('_', ' '),
      r.status,
      r.withdrawn_at ? format(new Date(r.withdrawn_at), 'dd/MM/yyyy') : '—',
    ]),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [59, 130, 246], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [245, 247, 250] },
  });

  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.text(`Page ${i} of ${pageCount} | Consent Register - Kenya DPA 2019 Compliance`, 14, doc.internal.pageSize.height - 10);
  }
  doc.save(`consent_records_${format(new Date(), 'yyyy-MM-dd')}.pdf`);
};

// =====================================================================
// ROPA annual review summary
// =====================================================================

export const exportROPASummaryToPDF = async () => {
  const { data, error } = await supabase
    .from('ropa_entries')
    .select('*')
    .eq('is_active', true)
    .order('activity_name');
  if (error || !data) throw new Error('Failed to fetch ROPA');

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const now = new Date();
  doc.setFontSize(18); doc.setFont('helvetica', 'bold');
  doc.text('Nyamira National Polytechnic', 14, 18);
  doc.setFontSize(13); doc.text('ROPA Annual Review Summary', 14, 26);
  doc.setFontSize(10); doc.setFont('helvetica', 'normal');
  doc.text(`Generated: ${format(now, 'PPpp')}`, 14, 33);

  const overdue = data.filter((e: any) => e.next_review_at && new Date(e.next_review_at) < now);
  const reviewedThisYear = data.filter((e: any) => e.review_year === now.getFullYear());
  doc.text(`Total entries: ${data.length}  |  Reviewed in ${now.getFullYear()}: ${reviewedThisYear.length}  |  Overdue: ${overdue.length}`, 14, 40);

  autoTable(doc, {
    startY: 46,
    head: [['Activity', 'Department', 'Legal Basis', 'Last Reviewed', 'Reviewed By', 'Next Review', 'Notes']],
    body: data.map((e: any) => [
      e.activity_name,
      e.department || '—',
      e.legal_basis,
      e.last_reviewed_at ? format(new Date(e.last_reviewed_at), 'dd/MM/yyyy') : '—',
      e.review_year ? String(e.review_year) : '—',
      e.next_review_at ? format(new Date(e.next_review_at), 'dd/MM/yyyy') : '—',
      (e.review_notes || '').substring(0, 60),
    ]),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [59, 130, 246], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [245, 247, 250] },
  });

  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.text(`Page ${i} of ${pageCount} | ROPA Annual Review - Section 28, Kenya DPA 2019`, 14, doc.internal.pageSize.height - 10);
  }
  doc.save(`ropa_review_summary_${format(now, 'yyyy-MM-dd')}.pdf`);
};
