export type ComplaintStatus = 'pending' | 'reviewing' | 'resolved' | 'rejected';

export type ComplainantType = 'student' | 'staff' | 'alumni' | 'other';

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
  createdAt: string;
  updatedAt: string;
  adminNotes?: string;
}

export const complaintCategories = [
  'Unauthorized access to academic records',
  'Unauthorized disclosure of student data',
  'Failure to obtain consent for data collection',
  'Denial of data access/correction request',
  'Unauthorized sharing of personal information',
  'Data breach or security incident',
  'Improper data retention',
  'Biometric data misuse',
  'CCTV/surveillance privacy violation',
  'Other data protection violation',
] as const;

export const departments = [
  'Academic Affairs',
  'Administration',
  'Business & Commerce',
  'Engineering & Technology',
  'Information Technology',
  'Hospitality & Tourism',
  'Applied Sciences',
  'Liberal Studies',
  'Student Affairs',
  'Finance',
  'Human Resources',
  'Library Services',
  'Examinations',
  'Other',
] as const;

export const complainantTypes: { value: ComplainantType; label: string }[] = [
  { value: 'student', label: 'Student' },
  { value: 'staff', label: 'Staff' },
  { value: 'alumni', label: 'Alumni' },
  { value: 'other', label: 'Other' },
];
