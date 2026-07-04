
## Context and honest framing

You're right that the cleanest way to sidestep the cross-border processing debate is to **hold as little personal data as possible, for as short a time as possible**, and to make sure whatever we do hold is either (a) not identifiable, or (b) exportable and purgeable on demand. This plan does that without breaking the portal's core job (letting citizens/trainees report complaints, DSARs, breaches, and give consent, and letting the DPO track SLAs).

I'm also answering your QR question and the wider "are we compliant with Kenyan law" question at the end.

---

## Part 1 — Redesign principles (what changes conceptually)

1. **Portal, not processor.** We stop treating the DB as a long-term record of citizens' personal data. It becomes a short-lived **workflow queue** for the DPO. Once a case is closed, personal data is exported to a signed PDF and purged from the DB.
2. **Data minimization by default.** Collect only what's needed to action the request. Make ID number, phone, and email optional wherever the DPA allows (complaints and DSARs can be pseudonymous with just a reference number + one contact channel).
3. **Short retention with automatic purge.** Every table gets an explicit retention clock. A scheduled function moves closed records to PDF, uploads the PDF to the DPO's own storage (or emails it to the DPO), and deletes the DB row.
4. **QR → public portal, no accounts.** All QR codes point to `https://nnpdataprotection.lovable.app/` (or the deep-link for a specific event). Citizens never create accounts. Only DPO/admin staff authenticate.
5. **Legal cover for what remains.** Cross-border processing gets explicit consent + a disclosed processor list; strategic-interest data (if any) gets mirrored or kept out.

---

## Part 2 — Concrete changes to build

### 2a. Retention + auto-purge engine

Add a new admin tab **"Retention & Purge"** and a scheduled edge function `retention-sweeper` that runs nightly.

Default retention windows (all configurable in a new `retention_policies` table, seeded with these values so the DPO can adjust without code changes):

| Record type | Live retention | After close | Action |
|---|---|---|---|
| Complaints | Until closed + 30 days | Export to PDF, delete row + attachments |
| DSAR requests | Until fulfilled + 30 days | Export to PDF, delete row |
| Breach records | 5 years (ODPC statutory minimum) | Keep; redact reporter PII after 1 year |
| Consent records (digital) | Duration of consent + 12 months after withdrawal | Export to PDF, delete signature image |
| Consent records (paper scan) | Same as above |
| Training events | 3 years then archive |
| Activity log | 2 years then rolling delete |
| Notification prefs | Delete on unsubscribe |
| Resolution feedback | Anonymize (drop email/ref link) after 90 days, keep rating for analytics |

The sweeper for each closed record:
1. Renders a **case-file PDF** (all fields, attachments listed with hashes, activity log, signatures).
2. Uploads it to a **`case-archives` private bucket** with a signed URL expiry the DPO chooses (default 7 days).
3. Emails the DPO the signed URL via Resend so they can download to **local storage** (their laptop, NNP file server, or a KE-hosted bucket if they procure one).
4. Deletes the DB row + attachment blobs.
5. Writes a tamper-evident audit line: `purged:<entity>:<id>:<sha256_of_pdf>:<timestamp>` — so we can prove we complied with the retention rule and the DPO holds the only remaining copy.

Admin also gets a **"Export & Purge now"** button per record for on-demand cleanup, and a **"Bulk export closed cases (ZIP)"** action that produces a single ZIP of PDFs for a date range — this is your "download to zip" ask.

### 2b. Data-minimization pass on existing forms

- **Complaint form**: make ID number and phone optional; require only *one* contact channel (email OR phone). Add a "Submit anonymously (I don't want updates)" option that stores only the narrative + category — no PII at all.
- **DSAR form**: DPA requires identity verification, so ID is needed *at the moment of fulfilment*, not at submission. Change flow to: submit with email + reference → DPO responds with a secure verification link → citizen uploads ID proof only then → DPO fulfils → everything purges 30 days later.
- **Consent form**: drop email/phone from mandatory fields (name + signature + purposes are enough for DPA s.32 consent). Keep them optional for withdrawal contact.
- **Feedback**: already anonymous; add explicit "no PII will be stored" copy.

### 2c. QR code → public portal (no account)

Confirmed. Update `PrintableConsentDialog.tsx` and any QR generator so:
- Default QR target = `https://nnpdataprotection.lovable.app/` (portal home).
- Per-event QR = `https://nnpdataprotection.lovable.app/consent/sign?event=<id>`.
- The `/consent/sign` route already works without authentication for citizens — verified in code. Same for `/submit-complaint`, `/dsar/new`, `/track-complaint`, `/track-dsar`.

Add a small **landing page tweak** on `/`: a prominent "I have a QR code" section that funnels scanners straight to the right action (Sign consent / File complaint / Make DSAR / Track my case) without any signup prompt.

### 2d. Cross-border transfer disclosures

Content-only edits (no schema change):
- `PrivacyPolicy.tsx`: add a "Where your data is processed" section naming the processor (Lovable Cloud), the region, the legal bases (consent + legitimate institutional interest), the retention windows above, and the citizen's right to request immediate purge.
- Consent form body text: append a one-line cross-border disclosure in EN/SW so consent is genuinely informed.
- Add a **"Right to erasure"** button on `/track-complaint` and `/track-dsar` that lets a citizen trigger export+purge of their own record without waiting for retention to expire.

### 2e. Optional local mirror (only if you want it)

If the DPO wants a defensive local copy, we add a second scheduled function `mirror-to-local` that pushes the nightly PDFs to any S3-compatible KE bucket (Safaricom Cloud, iColo, or an NNP on-prem MinIO). Needs KE storage credentials as secrets. Out of scope for the first pass — flag it and we do it in a follow-up.

---

## Part 3 — Compliance answer (Kenya legal frame)

### What we're covering with the redesign
- **DPA 2019 s.25 (principles)** — lawfulness, purpose limitation, data minimization, storage limitation: covered by 2b + 2a.
- **s.26 (rights of data subject)** — access, rectification, erasure, portability: DSAR flow + self-serve erasure button (2b, 2d).
- **s.28 (ROPA)** — already in the ROPA tab; add cross-border transfer flag per activity.
- **s.30 (lawful processing)** — consent + institutional legitimate interest for TVET operations, both disclosed.
- **s.32 (consent conditions)** — free, specific, informed, unambiguous: the consent form already meets this; disclosure text update in 2d closes the "informed" gap.
- **s.43 (breach notification, 72 h)** — already implemented in Breach module.
- **s.48–50 + Reg. 39–43 (cross-border transfer)** — lawful with consent + safeguards; disclosed in Privacy Policy and consent text. Local mirror optional (2e).
- **s.51 ("strategic interests" local copy)** — TVET trainees are post-secondary, so most records are outside the education-of-basic-learners carve-out. If NNP ever handles basic-learner data, that specific dataset should not enter this portal, or should use 2e.
- **ODPC registration** — confirm NNP is registered as a Data Controller and the filing lists "cloud processor, cross-border transfer" as the processing model. This is an admin task, not code.

### Other Kenyan laws worth naming
- **Computer Misuse and Cybercrimes Act 2018**: covered by RLS, role separation, audit log, breach register, and the retention/purge cycle (limits blast radius of any incident).
- **Access to Information Act 2016**: the DPO portal is an *access channel*, so the public routes and tracking pages already discharge this duty.
- **Consumer Protection Act 2012** and **Children Act 2022**: only relevant if minors interact — add an "Are you under 18? Get a guardian to co-sign" gate on the consent form (small UI addition).
- **Kenya Information and Communications Act (Consumer Protection Regs 2010)**: covered by the unsubscribe flow already built.

### What still needs a human decision (I won't code these blind)
1. **Retention values** in the table above — you approve or override before we run the sweeper.
2. **Do you want an on-prem/KE bucket** for 2e now or later?
3. **Anonymous complaints**: OK to enable? Some institutions want at least an email.
4. **Minors gate** on consent form: enable or skip?

---

## Files this plan will touch (when built)

- **New**: `supabase/functions/retention-sweeper/index.ts`, `supabase/functions/export-case-pdf/index.ts`, `src/components/RetentionManager.tsx`, `src/lib/caseFilePdf.ts`, `src/pages/RightToErasure.tsx`.
- **New migrations**: `retention_policies` table + `case-archives` private bucket + `purge_audit` table.
- **Edited**: `PrintableConsentDialog.tsx` (QR default), `PrivacyPolicy.tsx` (disclosures), `ComplaintFormWizard.tsx` / `DSARFormWizard.tsx` (minimization), `Index.tsx` (QR-scanner landing block), `ConsentManager.tsx` (per-record export+purge), `ROPAManager.tsx` (cross-border flag surfacing).

## Out of scope for this plan
- Migrating hosting to a KE region (not offered by Lovable Cloud).
- Building `mirror-to-local` until KE bucket credentials exist.
- E-signing exported PDFs on the DPO side.

## Acceptance
- Every closed complaint/DSAR/consent record auto-exports to a signed PDF and is purged after its retention window.
- DPO can download a ZIP of case PDFs for any date range from the Retention tab.
- Every QR generated by the system points at `https://nnpdataprotection.lovable.app/…` and requires no signup.
- Privacy Policy + consent text disclose cross-border processing and retention windows.
- Citizens can trigger their own erasure from the tracking pages.

**Confirm the retention values (or edit them), answer the four decisions above, and I'll implement.**
