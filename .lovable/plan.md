
# DPA Records Keeping: Consent, ROPA & Breach Register

To comply with the ministry directive and Kenya DPA 2019 (Sections 28, 29, 43), the portal needs three new record-keeping modules. All three live under the admin area, with one limited public-facing route for self-service consent capture at trainings.

## 1. Consent Records Module

A central registry of signed consent forms for staff, trainers, training attendees, students, and any other data subjects.

**Capture methods (both supported):**
- **Digital signing form** — public route `/consent/sign?event=<id>` where attendees fill in their details, tick consent purposes, draw a signature on a canvas, and submit. Used at trainings via tablet/QR code.
- **Upload of scanned paper form** — admin uploads a PDF/image of an in-person signed form and links it to a person + event/purpose.

**Each consent record stores:**
- Full name, ID/staff number, email, phone, role (staff / trainer / attendee / student / other)
- Purpose(s) of processing (training attendance, photography, marketing, certification, third-party sharing, etc. — multi-select from a configurable list)
- Legal basis (consent, contract, legitimate interest, legal obligation)
- Event/training name + date (optional link to a `training_events` table)
- Consent status: active, withdrawn, expired
- Granted at, expires at (optional), withdrawn at + reason
- Signature: drawn-signature PNG, OR uploaded scanned form, OR both
- Language of consent (EN/SW), version of consent text shown
- IP address + user agent (for digital captures, audit only)

**Admin features:**
- List, search, filter by role/purpose/status/event
- View detail with signature image and full audit trail
- One-click withdraw (records reason, timestamp, actor)
- Export per-event or per-person consent register (CSV + PDF) for ODPC inspection
- Automatic expiry warnings 30 days before `expires_at`

## 2. Records of Processing Activities (ROPA)

A static-but-editable register of every processing activity the polytechnic carries out — required by DPA Section 28. Pre-seed with the obvious ones (complaints handling, DSAR processing, student records, staff payroll, CCTV, training attendance) and let DPO add more.

**Each ROPA entry:**
- Activity name, description, department/unit
- Categories of data subjects (students, staff, trainers, visitors, etc.)
- Categories of personal data (identifiers, contact, biometric, special-category, etc.)
- Purpose and legal basis
- Recipients / third parties (with cross-border transfer flag + safeguards)
- Retention period
- Security measures summary
- DPIA required? + link/notes
- Owner (assigned DPO/admin), last reviewed at, next review date

**Features:**
- Admin-only CRUD
- Annual review reminders (status: current / due-for-review / overdue)
- Export full ROPA register to PDF for ODPC submission

## 3. Data Breach Register

A log of every personal-data breach or near-miss, satisfying the 72-hour notification duty (DPA Section 43).

**Each breach entry:**
- Reference number (auto), title, description
- Discovered at, occurred at, contained at, reported-to-ODPC at, notified-data-subjects at
- Severity (low / medium / high / critical)
- Status (open / under-investigation / contained / closed)
- Type (confidentiality / integrity / availability)
- Number of subjects affected, categories of data involved
- Root cause, remediation actions taken, lessons learned
- Reportable to ODPC? (computed: high/critical or >X subjects)
- Reportable to subjects? (yes/no + justification)
- Attachments (incident report, ODPC notification PDF)
- Assigned investigator, audit trail of all status changes

**Features:**
- Visible deadline countdown: red badge when 72h window approaching/passed
- Email alert to DPO on creation and at 24/48/72-hour milestones
- Export breach register (CSV + PDF) for audits
- "Generate ODPC notification draft" — pre-fills a PDF using ODPC-style template

## Admin Dashboard Integration

Add three new top-level tabs alongside existing ones: **Consent**, **ROPA**, **Breaches**. Each opens its own list/detail pane with the same look as the existing Complaints/DSAR tabs. Add three KPI cards to the dashboard summary row (active consents, ROPA entries due review, open breaches).

## Technical Notes

**New tables (migration):**
- `training_events` (id, name, date, location, organizer, language, created_by)
- `consent_records` (full schema above; `signature_path` and `scanned_form_path` reference the new private storage bucket)
- `consent_purposes` (small lookup table; seeded)
- `ropa_entries` (full schema above)
- `breach_records` (full schema above)
- `breach_attachments` (id, breach_id, file_path, file_name, mime_type, file_size)

**Storage:**
- New private bucket `consent-records` for signature PNGs and scanned forms — signed-URL access only, admin/DPO read.
- New private bucket `breach-attachments` — same access pattern.

**RLS:**
- All four record tables: admin + DPO full access via `has_role`. Public `INSERT` allowed only on `consent_records` (for the self-service signing page) with strict column whitelist via an edge function rather than direct insert, so we can validate the event ID, sanitize inputs, and rate-limit.
- Lookup tables (`consent_purposes`, `training_events`) are public-readable (needed by the signing page) and admin-writable.

**Edge functions:**
- `submit-consent` — validates payload (Zod), checks event exists & is open, stores signature image to bucket, inserts row, returns confirmation. Same server-side PII-stripping pattern used by the complaint tracker.
- `breach-deadline-check` — scheduled (or invoked from a cron) to email DPO at 24/48/72h and on consent expiry warnings.

**Frontend:**
- New components: `ConsentManager`, `ConsentSignDialog` (canvas signature via `react-signature-canvas`), `ConsentSignPage`, `ROPAManager`, `ROPAEntryDialog`, `BreachManager`, `BreachDetail`, `BreachAlertBadge`, `RecordsKPIWidget`.
- New routes: `/consent/sign` (public), no admin sub-routes — everything inside the dashboard tabs.
- Reuse `FileUpload`, `DeadlineBadge`, `StatusBadge`, `exportToPDF` patterns.
- Translations: extend `en.json` / `sw.json` with `consent.*`, `ropa.*`, `breach.*` keys; the public signing page is fully bilingual.

**Audit:** Every create/update/withdraw/close uses the existing `log_activity()` RPC so changes show up in the audit log.

**Memory:** Save a new `mem://features/records-keeping/...` memory describing the three modules and the consent self-service flow.

## Out of Scope (mention but do not build now)

- Auto-expiring or auto-rotating consent every N years
- Integration with an external HR system to pre-populate staff
- Public-facing consent withdrawal portal (admins withdraw on request for now)

## Suggested Build Order

1. Database migration + storage buckets + RLS (foundation; nothing else works without it).
2. Consent module (highest ministry priority — biggest pain point at trainings).
3. Breach register (regulatory urgency given 72h rule).
4. ROPA module (mostly static data entry, lowest interactive complexity).
5. Translations, exports, dashboard KPI widgets, scheduled alerts.

Approve this and I'll switch to build mode and implement it in that order.
