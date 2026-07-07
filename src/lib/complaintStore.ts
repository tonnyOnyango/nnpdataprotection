import { Complaint, ComplaintStatus, ComplaintPriority, ComplainantType, ComplaintAttachment, TeamMember } from '@/types/complaint';
import { supabase } from '@/integrations/supabase/client';

// Helper to map DB row to Complaint
const mapRowToComplaint = (row: any, assigneeName?: string | null): Complaint => ({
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
  assignedTo: row.assigned_to || undefined,
  assignedToName: assigneeName || undefined,
});

// Fetch all complaints from the database with assignee names
export const getComplaints = async (): Promise<Complaint[]> => {
  const { data, error } = await supabase
    .from('complaints')
    .select(`
      *,
      profiles!complaints_assigned_to_fkey(full_name)
    `)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching complaints:', error);
    return [];
  }

  return data.map(row => mapRowToComplaint(row, row.profiles?.full_name));
};

// Fetch a single complaint by ID with assignee name
export const getComplaintById = async (id: string): Promise<Complaint | undefined> => {
  const { data, error } = await supabase
    .from('complaints')
    .select(`
      *,
      profiles!complaints_assigned_to_fkey(full_name)
    `)
    .eq('id', id)
    .maybeSingle();

  if (error || !data) {
    console.error('Error fetching complaint:', error);
    return undefined;
  }

  return mapRowToComplaint(data, data.profiles?.full_name);
};

// Add a new complaint to the database
export const addComplaint = async (
  complaint: Omit<Complaint, 'id' | 'status' | 'priority' | 'createdAt' | 'updatedAt'> & { isAnonymous?: boolean }
): Promise<Complaint> => {
  // Attach user_id if logged in (best-effort; anonymous submissions still allowed)
  const { data: { user } } = await supabase.auth.getUser();

  const anonymous = complaint.isAnonymous === true;

  const { data, error } = await supabase
    .from('complaints')
    .insert({
      complainant_name: anonymous ? 'Anonymous' : complaint.complainantName,
      complainant_email: anonymous ? '' : complaint.complainantEmail.toLowerCase(),
      complainant_phone: anonymous ? '' : complaint.complainantPhone,
      complainant_type: anonymous ? 'other' : complaint.complainantType,
      complainant_id: anonymous ? null : (complaint.complainantId || null),
      department: anonymous ? null : (complaint.department || null),
      data_controller: complaint.dataController,
      category: complaint.category,
      description: complaint.description,
      date_of_incident: complaint.dateOfIncident,
      status: 'pending',
      user_id: anonymous ? null : (user?.id ?? null),
      is_anonymous: anonymous,
    })
    .select()
    .single();

  if (error || !data) {
    console.error('Error creating complaint:', error);
    throw new Error('Failed to submit complaint');
  }

  return mapRowToComplaint(data);
};

// Bulk update complaint statuses
export const bulkUpdateComplaintStatus = async (
  ids: string[],
  status: ComplaintStatus
): Promise<number> => {
  const { data, error } = await supabase
    .from('complaints')
    .update({ status })
    .in('id', ids)
    .select('id');

  if (error) {
    console.error('Error bulk updating complaints:', error);
    throw new Error('Failed to update complaints');
  }

  return data?.length || 0;
};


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
    .select(`
      *,
      profiles!complaints_assigned_to_fkey(full_name)
    `)
    .single();

  if (error || !data) {
    console.error('Error updating complaint:', error);
    return undefined;
  }

  return mapRowToComplaint(data, data.profiles?.full_name);
};

// Update complaint assignment
export const updateComplaintAssignment = async (
  id: string,
  assignedTo: string | null
): Promise<Complaint | undefined> => {
  const { data, error } = await supabase
    .from('complaints')
    .update({ assigned_to: assignedTo })
    .eq('id', id)
    .select(`
      *,
      profiles!complaints_assigned_to_fkey(full_name)
    `)
    .single();

  if (error || !data) {
    console.error('Error updating assignment:', error);
    return undefined;
  }

  return mapRowToComplaint(data, data.profiles?.full_name);
};

// Fetch team members (DPOs and admins) for assignment dropdown
export const getTeamMembers = async (): Promise<TeamMember[]> => {
  // First get user_ids with dpo or admin roles
  const { data: roleData, error: roleError } = await supabase
    .from('user_roles')
    .select('user_id, role')
    .in('role', ['dpo', 'admin']);

  if (roleError || !roleData) {
    console.error('Error fetching team roles:', roleError);
    return [];
  }

  const userIds = [...new Set(roleData.map(r => r.user_id))];
  
  if (userIds.length === 0) return [];

  // Then get their profiles
  const { data: profileData, error: profileError } = await supabase
    .from('profiles')
    .select('id, user_id, full_name')
    .in('user_id', userIds);

  if (profileError || !profileData) {
    console.error('Error fetching team profiles:', profileError);
    return [];
  }

  return profileData.map(p => ({
    id: p.id,
    userId: p.user_id,
    fullName: p.full_name || 'Unknown',
    email: '', // Email not available from profiles, but we have name
  }));
};

// Get complaint statistics from the database including overdue count
export const getComplaintStats = async () => {
  const { data, error } = await supabase
    .from('complaints')
    .select('status, deadline_at');

  if (error) {
    console.error('Error fetching stats:', error);
    return { total: 0, pending: 0, reviewing: 0, resolved: 0, rejected: 0, overdue: 0 };
  }

  const now = new Date();
  const total = data.length;
  const pending = data.filter(c => c.status === 'pending').length;
  const reviewing = data.filter(c => c.status === 'reviewing').length;
  const resolved = data.filter(c => c.status === 'resolved').length;
  const rejected = data.filter(c => c.status === 'rejected').length;
  const overdue = data.filter(c => 
    c.deadline_at && 
    new Date(c.deadline_at) < now && 
    (c.status === 'pending' || c.status === 'reviewing')
  ).length;

  return { total, pending, reviewing, resolved, rejected, overdue };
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
