# Roster-first consent packs for trainees and trainers

Today the portal can import a roster and separately print a signing sheet. This change makes the roster the starting point: upload the list, and the portal produces one print-ready pack — consent explanation first, then the signing list with each person's details pre-filled — so no more single forms per person.

## 1. Cohort type on import

The bulk import gains a cohort switch at the top: **Trainees** or **Trainers / Staff**.

| Cohort  | Identity fields stored                          |
| ------- | ----------------------------------------------- |
| Trainee | Full name, Admission number, Course, Department |
| Trainer | Full name, PF number, Department                |

Header auto-detection is extended for trainer sheets: "PF No", "PF Number", "Personal File No", "Staff No", "Payroll No" all map to the identifier column. The Course column is hidden for trainers; Department stays the official 8-department picklist. Records save with the matching subject role (student / trainer), and the identifier goes into the existing ID field so duplicate detection and withdrawal keep working unchanged.

## 2. Generated consent pack (one PDF)

From the import screen, "Generate consent pack" produces a single PDF:

**Page 1 — Consent summary and explanation**, tailored to the cohort, reusing the wording already in the trainee and trainer consent templates:
- Who the controller is and the DPO contact
- What data is collected (the category list below)
- Purposes, each as a plain-language line
- Legal basis (consent, s.32), retention period for that cohort, rights under Part V, and how to withdraw
- QR code to the public portal for withdrawal or enquiries

**Page 2 onward — Signing list**, pre-filled from the uploaded roster:

```text
# | Full name | Admission/PF no. | Course (trainees only) | Department | Consent Y/N | Signature | Date
```

Rows continue across pages with the header repeated, plus a trainer/officer certification block at the end. A blank version (ruled rows) stays available for classes where the list isn't ready.

The signed sheet is scanned back in and attached as the batch evidence, exactly as the current import flow expects.

## 3. Data categories to list on the form (Kenya DPA 2019)

Advice reflected in the generated wording — keep to the minimum needed for each cohort:

**Trainees** — name, admission number, course and department, national ID/birth certificate number, date of birth, contact details, next of kin/guardian, academic and examination records, fee and HELB/bursary details, photographs and video/audio taken at institutional events, attendance records.

**Trainers / staff** — name, PF number, department and job title, national ID and KRA PIN, contact details, next of kin, qualifications and professional registration, employment and payroll records, photographs and video/audio taken during official duties.

**Sensitive data (s.2 and s.44)** — health/medical, disability, religion, ethnicity and biometrics are listed separately with their own tick box, never bundled into a general consent, and only where there is a real need.

Retention wording per cohort: trainees — duration of study plus five years for academic records (permanent for certification records); permanent staff — until retirement or resignation per public service practice; contract and part-time trainers — contract duration plus five years. Consent for photographs and marketing is always presented as separately withdrawable.

## Technical notes

- `src/lib/rosterImport.ts`: add `cohort: "trainee" | "trainer"` to `RosterDefaults`, extend `HEADER_MAP` with PF/staff-number aliases, and make Course optional plus the identifier label cohort-aware in validation and the template/error CSVs.
- `src/lib/attendanceSheetPdf.ts`: add a leading explanation page (cohort-specific summary, purposes, retention, rights, QR) and cohort-aware table columns; keep the existing blank-sheet behaviour.
- Consent summary text is sourced from the existing `src/lib/consentFormPdf.ts` templates so the printed pack and the individual forms stay in sync — shared paragraphs move into an exported helper rather than being duplicated.
- `src/components/BulkTraineeImportDialog.tsx`: cohort selector, conditional Course column, PF-number labels, and a "Generate consent pack" button next to the existing signing-sheet action.
- `bulk-import-consent` edge function: accept `cohort` in the batch payload and set `subject_role` to `student` or `trainer` accordingly; the batch record stores the cohort. No schema change needed — `consent_records` already has `subject_role`, `department`, `course`, and `id_number`.