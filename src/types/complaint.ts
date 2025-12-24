export type ComplaintStatus = 'pending' | 'reviewing' | 'resolved' | 'rejected';

export interface Complaint {
  id: string;
  complainantName: string;
  complainantEmail: string;
  complainantPhone: string;
  dataController: string;
  category: string;
  description: string;
  dateOfIncident: string;
  status: ComplaintStatus;
  createdAt: string;
  updatedAt: string;
  adminNotes?: string;
}

export const complaintCategories = [
  'Unauthorized data collection',
  'Failure to obtain consent',
  'Data breach notification failure',
  'Denial of data access request',
  'Failure to correct inaccurate data',
  'Unauthorized data sharing',
  'Data retention beyond legal period',
  'Cross-border data transfer violation',
  'Profiling without consent',
  'Other',
] as const;
