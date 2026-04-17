import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format } from 'date-fns';
import type { Database } from '@/integrations/supabase/types';

type DSARRequest = Database['public']['Tables']['dsar_requests']['Row'];

const requestTypeLabels: Record<string, string> = {
  access: 'Access',
  rectification: 'Rectification',
  erasure: 'Erasure',
  restriction: 'Restriction',
  portability: 'Portability',
  objection: 'Objection',
};

const statusLabels: Record<string, string> = {
  pending: 'Pending',
  in_progress: 'In Progress',
  completed: 'Completed',
  rejected: 'Rejected',
};

export const exportDSARsToCSV = (requests: DSARRequest[], filename = 'dsar_requests') => {
  const headers = [
    'Reference ID',
    'Date Submitted',
    'Full Name',
    'Email',
    'Phone',
    'ID Number',
    'Request Type',
    'Relationship',
    'Department',
    'Status',
    'Deadline',
    'Processed At',
    'Description',
    'Admin Notes',
  ];

  const rows = requests.map((r) => [
    r.id,
    format(new Date(r.created_at), 'yyyy-MM-dd HH:mm'),
    r.full_name,
    r.email,
    r.phone || 'N/A',
    r.id_number || 'N/A',
    requestTypeLabels[r.request_type] || r.request_type,
    r.relationship_to_data,
    r.department || 'N/A',
    statusLabels[r.status] || r.status,
    r.deadline_at ? format(new Date(r.deadline_at), 'yyyy-MM-dd') : 'N/A',
    r.processed_at ? format(new Date(r.processed_at), 'yyyy-MM-dd HH:mm') : 'N/A',
    `"${(r.description || '').replace(/"/g, '""')}"`,
    `"${(r.admin_notes || '').replace(/"/g, '""')}"`,
  ]);

  const csvContent = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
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

export const exportDSARsToPDF = (requests: DSARRequest[], filename = 'dsar_requests') => {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('Nyamira National Polytechnic', 14, 15);
  doc.setFontSize(14);
  doc.text('Data Subject Access Requests Report', 14, 23);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Generated: ${format(new Date(), 'PPpp')}`, 14, 30);
  doc.text(`Total Requests: ${requests.length}`, 14, 36);

  const pending = requests.filter((r) => r.status === 'pending').length;
  const inProgress = requests.filter((r) => r.status === 'in_progress').length;
  const completed = requests.filter((r) => r.status === 'completed').length;
  const rejected = requests.filter((r) => r.status === 'rejected').length;

  doc.text(
    `Status Summary: Pending (${pending}) | In Progress (${inProgress}) | Completed (${completed}) | Rejected (${rejected})`,
    14,
    42
  );

  const tableData = requests.map((r) => [
    r.id.substring(0, 8) + '...',
    format(new Date(r.created_at), 'dd/MM/yyyy'),
    r.full_name.substring(0, 22),
    r.email.substring(0, 26),
    requestTypeLabels[r.request_type] || r.request_type,
    r.department?.substring(0, 18) || 'N/A',
    statusLabels[r.status] || r.status,
    r.deadline_at ? format(new Date(r.deadline_at), 'dd/MM/yyyy') : '-',
  ]);

  autoTable(doc, {
    startY: 48,
    head: [['Ref ID', 'Submitted', 'Requester', 'Email', 'Type', 'Department', 'Status', 'Deadline']],
    body: tableData,
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [59, 130, 246], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [245, 247, 250] },
  });

  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.text(
      `Page ${i} of ${pageCount} | DSAR Report - ODPC Compliance (Kenya DPA 2019)`,
      14,
      doc.internal.pageSize.height - 10
    );
  }

  doc.save(`${filename}_${format(new Date(), 'yyyy-MM-dd')}.pdf`);
};
