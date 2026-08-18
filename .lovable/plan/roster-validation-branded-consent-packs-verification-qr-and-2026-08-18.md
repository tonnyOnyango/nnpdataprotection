# Roster validation, branded consent packs, verification QR and portal reset

## 1. Stronger bulk upload validation
Row-level checks that differ by cohort, shown before anything is imported:

- Trainees: full name, admission number (format check), course required.
- Trainers: full name, PF/staff number (format check), department required.
- Shared: no duplicate ID in the file, no duplicate against consents already in the database, valid non-future consent date, valid department from the official list, sensible name length and characters.
- Errors show inline per row with a plain-language message, plus a summary strip ("12 valid, 3 need attention") and a blocking guard so import stays disabled while errors exist.
- Error CSV export keeps working and gains the reason column per row.

## 2. Preview before the PDF
A new "Preview consent pack" step opens a read-only preview showing:

- The consent summary exactly as it will print (cohort wording, purposes, retention, rights).
- The signing list as it will appear, with row count, consented count and the department/course header.
- Buttons: Back to edit, Download PDF, Download CSV.

## 3. Branded, landscape signing sheets
- Signing sheets switch to A4 landscape for wider signature and date columns.
- Every generated PDF and Excel/CSV export carries the same branded header: polytechnic logo, Kenya coat of arms, institution name, document title, generation date, page numbers and a Data Protection Office footer.
- Department list is printed on the summary page of department-scoped packs so wording is uniform across departments.

## 4. Split exports for fewer pages
- CSV export of the signing list.
- "Separate sheets per department / cohort" option that emits one clean sheet per group (a page break and fresh header per group in a single PDF, plus one CSV per group), so each department gets a short document instead of the full roster.

## 5. Audit trail
A new consent pack audit records:

- Who imported a roster, when, cohort, department/course, rows submitted, consented, skipped.
- Who generated a consent pack or signing sheet PDF, when, cohort, scope and row count.
- Verification page views (see below).

Shown as a filterable "Consent activity" panel in the admin console with CSV export.

## 6. Public QR verification page
New public route `/verify/:code` linked from the QR on every consent summary and signing sheet.

Following the data-minimisation duty in the Data Protection Act 2019, the page shows **only non-personal batch information**: institution and DPO contact, cohort (trainees / trainers / event), department or event name, consent date, the list of consent categories and purposes, retention period, and the rights and withdrawal routes. It does **not** offer a public name or ID lookup — that would disclose personal data to anyone holding the QR. Withdrawal goes through the existing identity-checked consent and DSAR routes, which the page links to.

Each view is logged as an anonymous access event (timestamp, code, page) with no IP, name or identifier stored.

## 7. Training-event consent signing sheet
- Event-specific signing sheet generated from the event record (name, date, organiser, venue), using event-tailored consent wording that supplements the existing individual form.
- A projectable QR panel in the admin console: fullscreen event QR the DPO can project so participants scan and reach the verification/sign page without an account. The same QR prints on the event sheet.

## 8. DPO portal reset for deployment
An admin-only "Reset portal for deployment" action, DPO role enforced server-side:

- Requires typing RESET to confirm and shows exactly what will be deleted.
- Downloads a ZIP archive of all data (CSV per table plus stored files) before anything is removed.
- Deletes: complaints, follow-ups, feedback, attachments, DSAR requests, consent records and batches, training events, breach records, activity and purge logs, and all files in the private storage buckets.
- Keeps: user accounts and roles, the ROPA register, retention policies and consent purpose settings.
- Writes a single reset entry to the audit log recording who reset the portal and when.

**How to reset:** Admin dashboard → Settings / Data management → Reset portal for deployment → review the summary → the archive downloads → type RESET → confirm.

## 9. UI/UX pass
Review of all screens for: consistent branded headers and spacing, mobile layout of the admin tables and wizards, clearer empty and loading states, keyboard and screen-reader labels on the roster grid, and consistent button hierarchy across dialogs.

## Technical notes
- Validation moves into `src/lib/rosterImport.ts` with cohort-aware rules; the dialog renders per-row errors from that result.
- `src/lib/attendanceSheetPdf.ts` becomes landscape and shares a new branded header/footer helper with `consentFormPdf.ts` and `exportUtils.ts`.
- New table for pack/import/verification audit events plus a public-readable verification view keyed by an opaque code; RLS keeps personal data out of the public path, and access logging is written via an edge function with the service role.
- New edge functions: verification lookup and logging, and a DPO-only `reset-portal` that archives to ZIP then purges, reusing the existing purge and archive helpers.
- New route `/verify/:code` added above the catch-all in `src/App.tsx`.
