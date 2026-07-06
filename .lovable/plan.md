## Scope

Six changes bundled into one plan:

1. Nightly `pg_cron` retention sweeper (replaces on-demand only).
2. Data-minimization pass on complaint / DSAR / consent forms.
3. Minors gate on the consent form.
4. Split consent templates into **Trainer / Trainee / Specific-training** (no field overlap) + optional AI-assisted draft for training-specific forms.
5. Fix the digital consent form: "Processing purposes" section not listing options.
6. KE-hosted local mirror — architecture only; needs credentials before build.

---

## 1. Nightly `pg_cron` retention sweeper

- Enable `pg_cron` + `pg_net` extensions.
- Schedule the existing `admin-bulk-purge` edge function to run daily at **02:00 EAT** (23:00 UTC) via `cron.schedule`, called through `net.http_post` with the anon key + a service header the function checks (already restricted to admin/DPO — we add a `X-Cron-Secret` fallback so the scheduler can invoke it without an admin JWT).
- Sweep uses per-entity retention windows already in `retention_policies` (complaints closed 30d, DSAR fulfilled 30d, consent withdrawn 12m, activity log 2y, feedback anonymize 90d).
- Each run writes a `purge_audit` row and, if any records purged, uploads the ZIP to `case-archives` and emails the DPO a 7-day signed URL via Resend.
- New Retention Manager UI additions: last-run timestamp, next-run countdown, "Pause schedule" toggle, cron secret rotation button.
- Schedule SQL is inserted via `supabase--insert` (not migration) because it contains the project-specific function URL + anon key.

## 2. Data-minimization on the three forms

**Complaint form (`ComplaintFormWizard.tsx`)**
- Add "Submit anonymously" toggle at step 1. When on: ID, name, email, phone all hidden; only category, narrative, optional attachment stored. Tracking pin still generated for follow-ups.
- When off: require *one* of email OR phone (not both). ID number always optional.
- Copy update: "You'll only be contacted through the channel you provide."

**DSAR form (`DSARFormWizard.tsx`)**
- Split into two stages:
  - Stage 1 (submit): email + reference + request type + brief description. No ID upload.
  - Stage 2 (fulfilment): DPO emails a secure verification link → citizen uploads ID at that step → DPO releases the data → 30-day purge clock starts.
- Remove ID field from initial submission; add a "Verification pending" status to `dsar_requests`.

**Digital consent form (`ConsentSign.tsx`)**
- Email + phone become optional (already are in schema; UI copy update + validation drop).
- **Bug fix**: "Processing purposes" section shows no options because `consent_purposes` may be empty on this project. Add:
  - Seed migration that inserts default purposes if `consent_purposes` is empty (photos_videos, marketing, government_reporting, payroll, academic_records, event_communication) with EN/SW labels.
  - Fallback UI: if purposes list is empty at load, show a hardcoded default set + a warning banner for admins.

## 3. Minors gate on consent form

- Add DOB field (or "Are you under 18?" toggle) before purposes.
- If under 18:
  - Block direct signature.
  - Show guardian block: guardian full name, guardian ID number, guardian relationship, guardian signature canvas.
  - Store `is_minor=true`, `guardian_*` fields on `consent_records` (schema addition via migration).
  - Consent text swaps to guardian-consent wording (EN/SW).
- Same gate mirrored on the printable PDF: "Guardian signature" block appears when template = trainee AND admin ticks a "For minors" checkbox in `PrintableConsentDialog`.

## 4. Three separate consent templates + AI-assisted training form

Rework `consentFormPdf.ts` templates so **no field overlaps between roles**:

| Template | Signer identifier | Duration (DPA-aligned) | Notes |
|---|---|---|---|
| **Trainer** (staff/lecturer) | PF number, Designation, Department | Permanent staff: until retirement/resignation. Contract: duration of contract + 5y | Staff-specific purposes only |
| **Trainee** (student) | Admission number, Course, Year of study | Duration of enrolment + 5y post-completion (aligns with TVETA record retention) | Trainee-specific purposes only |
| **Specific training** (capacity building, ministry visits, external workshops) | Organisation, Role at event, National ID (optional) | 5 years from event date, or shorter if declared in the event brief | Purposes come from the event, not from trainee/staff defaults |

**Duration guidance (surfaced in-app as tooltips, based on Kenya DPA 2019 s.39 storage limitation + sector norms):**
- Employment records: 5y post-employment.
- Student academic records: 5y post-completion (TVETA guideline).
- One-off training/event records: 5y from event date.
- Photos/videos for marketing: withdrawable at any time; 120-day take-down window for new material.
- All above are stored in `retention_policies` and editable in Retention Manager, so the DPO can override.

**Split UI in `PrintableConsentDialog.tsx`**: three tabs (Trainer / Trainee / Specific training) with only the fields relevant to that role. Selecting an event auto-switches to the Specific-training tab.

**AI-assisted draft (Specific-training tab only)**
- New "Draft with AI" button. Uses Lovable AI Gateway (`google/gemini-3-flash-preview`) via a new edge function `draft-consent-purposes`.
- Input: event name, date, organiser, description, expected attendee type.
- Output: structured JSON — `{ intro, purposes[], duration_note, withdrawal_note }` in EN + SW.
- Result shown in an editable textarea block. Admin edits → clicks "Approve & use" → PDF is generated with that content. Nothing is saved to `consent_purposes` unless admin also ticks "Save as reusable template".

## 5. KE-hosted local mirror (architecture only)

Building requires a KE S3-compatible bucket. Plan produces the design; build is deferred:
- New edge function `mirror-to-local` triggered at end of each nightly sweep.
- Uses env vars (to be added later): `KE_MIRROR_ENDPOINT`, `KE_MIRROR_BUCKET`, `KE_MIRROR_ACCESS_KEY`, `KE_MIRROR_SECRET_KEY`, `KE_MIRROR_REGION`.
- Uploads the same ZIP produced by `admin-bulk-purge` to the KE bucket with a date-partitioned key (`archives/YYYY/MM/DD/<sha256>.zip`).
- Records mirror status on `purge_audit` (`mirror_status`, `mirror_url_or_key`).
- **Recommendation to user**: Safaricom Cloud (M-PESA-linked KE region) or iColo Nairobi with MinIO. Cheapest path: procure ~5 GB/month, S3-compatible, RSA-encrypted at rest.
- **Question for you**: do you have a bucket now, or should we leave the function stubbed and disabled until you procure one?

---

## Compliance notes (Kenya DPA 2019)

- s.25 (data minimization) — item 2 directly implements.
- s.30 + s.32 (consent) — items 3 + 4 make consent granular per role and add guardian consent for minors (also aligns with Children Act 2022).
- s.39 (storage limitation) — items 1 + 5 enforce the retention windows automatically.
- s.48–50 (cross-border) — item 5 provides the local-copy safeguard when strategic-interest data is involved.

---

## Files this plan will touch

**New**
- `supabase/functions/draft-consent-purposes/index.ts` (AI draft, Lovable AI Gateway)
- `supabase/functions/mirror-to-local/index.ts` (stubbed, disabled until creds)
- Migration: seed `consent_purposes` if empty; add `is_minor`, `guardian_full_name`, `guardian_id_number`, `guardian_relationship`, `guardian_signature_path` to `consent_records`; add `verification_status` to `dsar_requests`; add `is_anonymous` to `complaints`; add `mirror_status`, `mirror_key` to `purge_audit`.
- `supabase--insert` call: `cron.schedule` for nightly sweeper + `X-Cron-Secret` support.

**Edited**
- `src/pages/ConsentSign.tsx` — minors gate, purpose fallback list, optional email/phone, role-specific fields.
- `src/lib/consentFormPdf.ts` — three separated templates, no shared fields, guardian block.
- `src/components/PrintableConsentDialog.tsx` — Trainer/Trainee/Specific-training tabs, "For minors" toggle, "Draft with AI" flow for Specific-training.
- `src/components/ComplaintFormWizard.tsx` — anonymous mode + one-channel rule.
- `src/components/DSARFormWizard.tsx` — two-stage identity verification.
- `src/components/RetentionManager.tsx` — schedule status, pause toggle, cron secret rotation.
- `supabase/functions/admin-bulk-purge/index.ts` — accept `X-Cron-Secret` alongside admin JWT.

## Out of scope
- Building `mirror-to-local` until KE bucket credentials exist.
- Migrating primary hosting to a KE region (not offered by Lovable Cloud).
- DPO-side e-signing of exported PDFs.

## Decisions needed before build
1. **KE bucket**: procure now, or ship `mirror-to-local` stubbed?
2. **Cron time**: 02:00 EAT OK, or different?
3. **AI draft persistence**: should approved AI-generated purposes save as a reusable template by default, or only when admin ticks the box?
4. **Anonymous complaints**: enable, or keep at least one contact channel mandatory?
