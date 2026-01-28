export type ComplaintStatus = 'pending' | 'reviewing' | 'resolved' | 'rejected';

export type ComplaintPriority = 'low' | 'medium' | 'high' | 'urgent';

export type ComplainantType = 'student' | 'staff' | 'alumni' | 'external' | 'other';

export interface ComplaintAttachment {
  id: string;
  complaintId: string;
  fileName: string;
  filePath: string;
  fileSize: number;
  mimeType: string;
  createdAt: string;
}

export interface Complaint {
  id: string;
  complainantName: string;
  complainantEmail: string;
  complainantPhone: string;
  complainantType: ComplainantType;
  complainantId: string;
  department: string;
  dataController: string;
  category: string;
  description: string;
  dateOfIncident: string;
  status: ComplaintStatus;
  priority: ComplaintPriority;
  createdAt: string;
  updatedAt: string;
  adminNotes?: string;
  deadlineAt?: string;
  assignedTo?: string;
  assignedToName?: string;
}

export interface TeamMember {
  id: string;
  userId: string;
  fullName: string;
  email: string;
}

// Based on Kenya Data Protection Act 2019 and ODPC guidelines
// These categories align with data subject rights violations per Section 26-29 of the Act
export const complaintCategories = [
  // Right to be informed (Section 26)
  'Failure to inform about data collection purpose',
  'Lack of transparency in data processing',
  
  // Right of access (Section 26(b))
  'Denial of access to personal data',
  'Delayed response to data access request',
  
  // Right to object (Section 26(c))
  'Ignored objection to data processing',
  'Continued processing despite objection',
  
  // Right to rectification (Section 26(d))
  'Refusal to correct inaccurate data',
  'Failure to update personal information',
  
  // Right to erasure/deletion (Section 26(e))
  'Refusal to delete personal data',
  'Improper data retention beyond purpose',
  
  // Consent violations (Section 30-32)
  'Processing without valid consent',
  'Failure to obtain consent for data collection',
  'Processing of minor\'s data without guardian consent',
  
  // Unauthorized disclosure/sharing
  'Unauthorized disclosure of personal data',
  'Sharing data with third parties without consent',
  'Publication of photos/images without consent',
  
  // Data security (Section 41)
  'Data breach or security incident',
  'Inadequate data protection measures',
  
  // Sensitive personal data violations
  'Misuse of biometric data',
  'Unauthorized processing of health records',
  
  // Surveillance and monitoring
  'CCTV/surveillance privacy violation',
  'Unlawful monitoring or tracking',
  
  // Cross-border transfer (Section 48)
  'Unauthorized transfer of data outside Kenya',
  
  // Other
  'Other data protection violation',
] as const;

export const departments = [
  'Agriculture & Environmental Studies',
  'Building & Civil Engineering',
  'Computing & Informatics',
  'Electrical & Electronic Engineering',
  'Business & Entrepreneurship',
  'Fashion Design & Cosmetology',
  'Hospitality',
  'Mechanical & Automotive Engineering',
  'Other',
] as const;

export const complainantTypes: { value: ComplainantType; label: string }[] = [
  { value: 'student', label: 'Current Student' },
  { value: 'staff', label: 'Staff Member' },
  { value: 'alumni', label: 'Alumni/Former Student' },
  { value: 'external', label: 'External Party (visitor, training participant, etc.)' },
  { value: 'other', label: 'Other' },
];

export const priorityLevels: { value: ComplaintPriority; label: string; color: string }[] = [
  { value: 'low', label: 'Low', color: 'bg-muted text-muted-foreground' },
  { value: 'medium', label: 'Medium', color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' },
  { value: 'high', label: 'High', color: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' },
  { value: 'urgent', label: 'Urgent', color: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' },
];
