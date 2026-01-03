import { Complaint, ComplaintStatus, ComplainantType, ComplaintAttachment } from '@/types/complaint';
import { supabase } from '@/integrations/supabase/client';

// In-memory store for demo purposes (would be replaced by Supabase in production)
let complaints: Complaint[] = [
  {
    id: '1',
    complainantName: 'Jane Wanjiku',
    complainantEmail: 'jane.wanjiku@email.com',
    complainantPhone: '+254 712 345 678',
    complainantType: 'student',
    complainantId: 'NNP/2023/001',
    department: 'Business & Commerce',
    dataController: 'Examinations Department',
    category: 'Unauthorized access to academic records',
    description: 'My academic records were accessed and shared without my consent. I discovered that my grades were discussed openly during a staff meeting.',
    dateOfIncident: '2024-12-15',
    status: 'pending',
    createdAt: '2024-12-20T10:30:00Z',
    updatedAt: '2024-12-20T10:30:00Z',
  },
  {
    id: '2',
    complainantName: 'Peter Omondi',
    complainantEmail: 'p.omondi@email.com',
    complainantPhone: '+254 722 987 654',
    complainantType: 'staff',
    complainantId: 'STAFF/HR/045',
    department: 'Human Resources',
    dataController: 'Administration',
    category: 'Denial of data access/correction request',
    description: 'I submitted a data access request to view my personnel file, but the administration has refused to provide me with access after 30 days.',
    dateOfIncident: '2024-11-28',
    status: 'reviewing',
    createdAt: '2024-12-10T14:20:00Z',
    updatedAt: '2024-12-18T09:15:00Z',
    adminNotes: 'Contacted administration for response. Awaiting documentation.',
  },
  {
    id: '3',
    complainantName: 'Aisha Mohamed',
    complainantEmail: 'aisha.m@email.com',
    complainantPhone: '+254 733 456 789',
    complainantType: 'alumni',
    complainantId: 'NNP/2020/156',
    department: 'Information Technology',
    dataController: 'Student Affairs',
    category: 'Data breach or security incident',
    description: 'I discovered that my personal contact information and academic history were exposed in a data breach through a social media post.',
    dateOfIncident: '2024-12-01',
    status: 'resolved',
    createdAt: '2024-12-05T08:45:00Z',
    updatedAt: '2024-12-22T16:30:00Z',
    adminNotes: 'Investigation completed. Security measures enhanced. Affected parties notified.',
  },
];

export const getComplaints = (): Complaint[] => {
  return [...complaints].sort((a, b) => 
    new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
};

export const getComplaintById = (id: string): Complaint | undefined => {
  return complaints.find(c => c.id === id);
};

export const addComplaint = (complaint: Omit<Complaint, 'id' | 'status' | 'createdAt' | 'updatedAt'>): Complaint => {
  const newComplaint: Complaint = {
    ...complaint,
    complainantType: complaint.complainantType as ComplainantType,
    id: Date.now().toString(),
    status: 'pending',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  complaints.push(newComplaint);
  return newComplaint;
};

export const updateComplaintStatus = (id: string, status: ComplaintStatus, adminNotes?: string): Complaint | undefined => {
  const index = complaints.findIndex(c => c.id === id);
  if (index === -1) return undefined;
  
  complaints[index] = {
    ...complaints[index],
    status,
    adminNotes: adminNotes || complaints[index].adminNotes,
    updatedAt: new Date().toISOString(),
  };
  
  return complaints[index];
};

export const getComplaintStats = () => {
  const total = complaints.length;
  const pending = complaints.filter(c => c.status === 'pending').length;
  const reviewing = complaints.filter(c => c.status === 'reviewing').length;
  const resolved = complaints.filter(c => c.status === 'resolved').length;
  const rejected = complaints.filter(c => c.status === 'rejected').length;
  
  return { total, pending, reviewing, resolved, rejected };
};

// File attachment functions using Supabase storage
export const uploadAttachment = async (
  complaintId: string,
  file: File
): Promise<ComplaintAttachment | null> => {
  const filePath = `${complaintId}/${Date.now()}-${file.name}`;
  
  // Upload to storage
  const { error: uploadError } = await supabase.storage
    .from('complaint-attachments')
    .upload(filePath, file);

  if (uploadError) {
    console.error('Error uploading file:', uploadError);
    throw new Error(`Failed to upload ${file.name}`);
  }

  // Create record in database
  const { data, error: dbError } = await supabase
    .from('complaint_attachments')
    .insert({
      complaint_id: complaintId,
      file_name: file.name,
      file_path: filePath,
      file_size: file.size,
      mime_type: file.type,
    })
    .select()
    .single();

  if (dbError) {
    console.error('Error creating attachment record:', dbError);
    throw new Error(`Failed to save ${file.name} metadata`);
  }

  return {
    id: data.id,
    complaintId: data.complaint_id,
    fileName: data.file_name,
    filePath: data.file_path,
    fileSize: data.file_size,
    mimeType: data.mime_type,
    createdAt: data.created_at,
  };
};

export const getComplaintAttachments = async (
  complaintId: string
): Promise<ComplaintAttachment[]> => {
  const { data, error } = await supabase
    .from('complaint_attachments')
    .select('*')
    .eq('complaint_id', complaintId)
    .order('created_at', { ascending: true });

  if (error) {
    console.error('Error fetching attachments:', error);
    return [];
  }

  return data.map(row => ({
    id: row.id,
    complaintId: row.complaint_id,
    fileName: row.file_name,
    filePath: row.file_path,
    fileSize: row.file_size,
    mimeType: row.mime_type,
    createdAt: row.created_at,
  }));
};

export const getAttachmentPublicUrl = (filePath: string): string => {
  const { data } = supabase.storage
    .from('complaint-attachments')
    .getPublicUrl(filePath);
  return data.publicUrl;
};
