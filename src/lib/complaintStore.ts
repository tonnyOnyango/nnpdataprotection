import { Complaint, ComplaintStatus, ComplaintPriority, ComplainantType, ComplaintAttachment } from '@/types/complaint';
import { supabase } from '@/integrations/supabase/client';

// Fetch all complaints from the database
export const getComplaints = async (): Promise<Complaint[]> => {
  const { data, error } = await supabase
    .from('complaints')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching complaints:', error);
    return [];
  }

  return data.map(row => ({
    id: row.id,
    complainantName: row.complainant_name,
    complainantEmail: row.complainant_email,
    complainantPhone: row.complainant_phone,
    complainantType: row.complainant_type as ComplainantType,
    complainantId: row.complainant_id || '',
    department: row.department || '',
    dataController: row.data_controller,
    category: row.category,
    description: row.description,
    dateOfIncident: row.date_of_incident,
    status: row.status as ComplaintStatus,
    priority: (row.priority as ComplaintPriority) || 'medium',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    adminNotes: row.admin_notes || undefined,
    deadlineAt: row.deadline_at || undefined,
  }));
};

// Fetch a single complaint by ID
export const getComplaintById = async (id: string): Promise<Complaint | undefined> => {
  const { data, error } = await supabase
    .from('complaints')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error || !data) {
    console.error('Error fetching complaint:', error);
    return undefined;
  }

  return {
    id: data.id,
    complainantName: data.complainant_name,
    complainantEmail: data.complainant_email,
    complainantPhone: data.complainant_phone,
    complainantType: data.complainant_type as ComplainantType,
    complainantId: data.complainant_id || '',
    department: data.department || '',
    dataController: data.data_controller,
    category: data.category,
    description: data.description,
    dateOfIncident: data.date_of_incident,
    status: data.status as ComplaintStatus,
    priority: (data.priority as ComplaintPriority) || 'medium',
    createdAt: data.created_at,
    updatedAt: data.updated_at,
    adminNotes: data.admin_notes || undefined,
    deadlineAt: data.deadline_at || undefined,
  };
};

// Add a new complaint to the database
export const addComplaint = async (
  complaint: Omit<Complaint, 'id' | 'status' | 'priority' | 'createdAt' | 'updatedAt'>
): Promise<Complaint> => {
  const { data, error } = await supabase
    .from('complaints')
    .insert({
      complainant_name: complaint.complainantName,
      complainant_email: complaint.complainantEmail.toLowerCase(),
      complainant_phone: complaint.complainantPhone,
      complainant_type: complaint.complainantType,
      complainant_id: complaint.complainantId || null,
      department: complaint.department || null,
      data_controller: complaint.dataController,
      category: complaint.category,
      description: complaint.description,
      date_of_incident: complaint.dateOfIncident,
      status: 'pending',
    })
    .select()
    .single();

  if (error || !data) {
    console.error('Error creating complaint:', error);
    throw new Error('Failed to submit complaint');
  }

  return {
    id: data.id,
    complainantName: data.complainant_name,
    complainantEmail: data.complainant_email,
    complainantPhone: data.complainant_phone,
    complainantType: data.complainant_type as ComplainantType,
    complainantId: data.complainant_id || '',
    department: data.department || '',
    dataController: data.data_controller,
    category: data.category,
    description: data.description,
    dateOfIncident: data.date_of_incident,
    status: data.status as ComplaintStatus,
    priority: (data.priority as ComplaintPriority) || 'medium',
    createdAt: data.created_at,
    updatedAt: data.updated_at,
    adminNotes: data.admin_notes || undefined,
    deadlineAt: data.deadline_at || undefined,
  };
};

// Update complaint status and/or priority
export const updateComplaintStatus = async (
  id: string,
  status: ComplaintStatus,
  adminNotes?: string,
  priority?: ComplaintPriority
): Promise<Complaint | undefined> => {
  const updateData: { status: string; admin_notes?: string; priority?: string } = { status };
  if (adminNotes !== undefined) {
    updateData.admin_notes = adminNotes;
  }
  if (priority !== undefined) {
    updateData.priority = priority;
  }

  const { data, error } = await supabase
    .from('complaints')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (error || !data) {
    console.error('Error updating complaint:', error);
    return undefined;
  }

  return {
    id: data.id,
    complainantName: data.complainant_name,
    complainantEmail: data.complainant_email,
    complainantPhone: data.complainant_phone,
    complainantType: data.complainant_type as ComplainantType,
    complainantId: data.complainant_id || '',
    department: data.department || '',
    dataController: data.data_controller,
    category: data.category,
    description: data.description,
    dateOfIncident: data.date_of_incident,
    status: data.status as ComplaintStatus,
    priority: (data.priority as ComplaintPriority) || 'medium',
    createdAt: data.created_at,
    updatedAt: data.updated_at,
    adminNotes: data.admin_notes || undefined,
    deadlineAt: data.deadline_at || undefined,
  };
};

// Get complaint statistics from the database
export const getComplaintStats = async () => {
  const { data, error } = await supabase
    .from('complaints')
    .select('status');

  if (error) {
    console.error('Error fetching stats:', error);
    return { total: 0, pending: 0, reviewing: 0, resolved: 0, rejected: 0 };
  }

  const total = data.length;
  const pending = data.filter(c => c.status === 'pending').length;
  const reviewing = data.filter(c => c.status === 'reviewing').length;
  const resolved = data.filter(c => c.status === 'resolved').length;
  const rejected = data.filter(c => c.status === 'rejected').length;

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

export const getAttachmentSignedUrl = async (filePath: string): Promise<string> => {
  const { data, error } = await supabase.storage
    .from('complaint-attachments')
    .createSignedUrl(filePath, 3600); // 1 hour expiry
  if (error || !data) {
    console.error('Error getting signed URL:', error);
    return '';
  }
  return data.signedUrl;
};

// Keep old function for backward compatibility but mark as deprecated
export const getAttachmentPublicUrl = (filePath: string): string => {
  const { data } = supabase.storage
    .from('complaint-attachments')
    .getPublicUrl(filePath);
  return data.publicUrl;
};
