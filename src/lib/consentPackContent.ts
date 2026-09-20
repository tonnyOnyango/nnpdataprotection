export type Cohort = "trainee" | "trainer" | "event";

export interface CohortCopy {
  label: string;
  idLabel: string;
  title: string;
  intro: string;
  dataCategories: string[];
  sensitive: string[];
  retention: string[];
  rights: string[];
}

const RIGHTS = [
  "Be informed of the use of your personal data (s.26(a)).",
  "Access your personal data held by the Polytechnic (s.26(b)).",
  "Object to processing, or request correction or deletion of false or misleading data (s.26(c)-(d)).",
  "Withdraw this consent at any time, without affecting the lawfulness of processing already carried out (s.32(3)).",
  "Lodge a complaint with the Office of the Data Protection Commissioner.",
];

export const COHORT_COPY: Record<Cohort, CohortCopy> = {
  trainee: {
    label: "Trainee",
    idLabel: "Admission no.",
    title: "Trainee Consent for Personal Data Processing",
    intro:
      "The Nyamira National Polytechnic, as data controller, seeks your consent under section 32 of the Data Protection Act, 2019 to collect and process your personal data for the purposes listed below. Providing this consent is voluntary and you may withdraw it at any time through the Data Protection Portal.",
    dataCategories: [
      "Full name, admission number, course and department",
      "National ID or birth certificate number, and date of birth",
      "Contact details and next of kin / guardian details",
      "Academic, examination and attendance records",
      "Fees, HELB and bursary details",
      "Photographs, video and audio recorded at institutional events",
    ],
    sensitive: [
      "Health or medical information and disability status",
      "Religion or ethnicity, where required for statutory reporting",
      "Biometric data, where used for identification",
    ],
    retention: [
      "Academic and certification records — retained for the duration of study plus five (5) years; certification records may be retained permanently as institutional archives.",
      "Photographs and promotional material — retained until consent is withdrawn.",
    ],
    rights: RIGHTS,
  },
  event: {
    label: "Event participant",
    idLabel: "ID / Organisation",
    title: "TRAINING / EVENT DATA PROTECTION CONSENT",
    intro:
      "The Nyamira National Polytechnic, as data controller, seeks your consent under section 32 of the Data Protection Act, 2019 to collect and process your personal data in connection with this training or event. Providing this consent is voluntary, it is not a condition of attending, and you may withdraw it at any time through the Data Protection Portal.",
    dataCategories: [
      "Full name, organisation or institution and role at the event",
      "Contact details provided for event administration",
      "National ID or staff/admission number used to verify attendance",
      "Attendance register, participation and certification records",
      "Photographs, video and audio recorded during the event",
    ],
    sensitive: [
      "Dietary or accessibility requirements that reveal health information",
      "Religion or ethnicity, where required for statutory or sponsor reporting",
    ],
    retention: [
      "Attendance and certification records — retained for five (5) years after the event for reporting and verification.",
      "Photographs and promotional material — retained until consent is withdrawn.",
      "Contact details collected only for event administration — deleted within twelve (12) months of the event.",
    ],
    rights: RIGHTS,
  },
  trainer: {
    label: "Trainer / Staff",
    idLabel: "PF no.",
    title: "Trainer/Staff Consent for Personal Data Processing",
    intro:
      "The Nyamira National Polytechnic, as data controller, seeks your consent under section 32 of the Data Protection Act, 2019 to collect and process your personal data as a trainer or member of staff for the purposes listed below. Providing this consent is voluntary and you may withdraw it at any time through the Data Protection Portal.",
    dataCategories: [
      "Full name, PF number, department and job title",
      "National ID number and KRA PIN",
      "Contact details and next of kin details",
      "Qualifications and professional registration details",
      "Employment, payroll and performance records",
      "Photographs, video and audio recorded during official duties, lectures and events",
    ],
    sensitive: [
      "Health or medical information and disability status",
      "Religion or ethnicity, where required for statutory reporting",
      "Biometric data, where used for attendance or identification",
    ],
    retention: [
      "Permanent and pensionable staff — until retirement or resignation, in line with public service records-retention practice.",
      "Contract, part-time and visiting trainers — for the duration of the contract plus five (5) years.",
      "Photographs and promotional material — retained until consent is withdrawn.",
    ],
    rights: RIGHTS,
  },
};