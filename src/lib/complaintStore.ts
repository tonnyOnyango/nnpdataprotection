import { Complaint, ComplaintStatus } from '@/types/complaint';

// In-memory store for demo purposes (would be replaced by Supabase in production)
let complaints: Complaint[] = [
  {
    id: '1',
    complainantName: 'Jane Wanjiku',
    complainantEmail: 'jane.wanjiku@email.com',
    complainantPhone: '+254 712 345 678',
    dataController: 'ABC Bank Kenya',
    category: 'Unauthorized data sharing',
    description: 'My personal banking information was shared with third-party marketing companies without my consent. I have been receiving unsolicited calls and messages from companies I have never interacted with.',
    dateOfIncident: '2024-12-15',
    status: 'pending',
    createdAt: '2024-12-20T10:30:00Z',
    updatedAt: '2024-12-20T10:30:00Z',
  },
  {
    id: '2',
    complainantName: 'Peter Omondi',
    complainantEmail: 'p.omondi@gmail.com',
    complainantPhone: '+254 722 987 654',
    dataController: 'TechCorp Solutions Ltd',
    category: 'Denial of data access request',
    description: 'I submitted a data access request under Section 26 of the Data Protection Act, but the company has refused to provide me with a copy of my personal data after 30 days.',
    dateOfIncident: '2024-11-28',
    status: 'reviewing',
    createdAt: '2024-12-10T14:20:00Z',
    updatedAt: '2024-12-18T09:15:00Z',
    adminNotes: 'Contacted data controller for response. Awaiting documentation.',
  },
  {
    id: '3',
    complainantName: 'Aisha Mohamed',
    complainantEmail: 'aisha.m@outlook.com',
    complainantPhone: '+254 733 456 789',
    dataController: 'Health Plus Insurance',
    category: 'Data breach notification failure',
    description: 'I discovered that my health records were exposed in a data breach through a news article, but the company never notified me directly as required by the Data Protection Act.',
    dateOfIncident: '2024-12-01',
    status: 'resolved',
    createdAt: '2024-12-05T08:45:00Z',
    updatedAt: '2024-12-22T16:30:00Z',
    adminNotes: 'Investigation completed. Company issued formal apology and notification. Fine issued.',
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
