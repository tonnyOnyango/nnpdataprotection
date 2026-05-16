## Goal

Add a **Printable Consent Form** generator inside the admin Consent Manager that produces an official Nyamira National Polytechnic consent form PDF in three templates — **Trainee**, **Staff**, and **Training-specific** — with a QR code to the Data Guardian portal (or to a specific training's consent sign URL). This complements the existing digital `/consent/sign` flow for situations where pen-and-paper signing is needed (orientation week, in-person trainings, off-site events, low-connectivity).

I also include a separate note answering your **Kenya DPA 2019 data residency** question so we can decide what (if anything) to change architecturally.

---

## Part 1 — Printable Consent Form Generator

### Where it lives
- New button **"Generate Consent Form (PDF)"** in `ConsentManager.tsx` (admin → Consent tab).
- Also a per-event **"Print Form"** button next to each training event's QR/link buttons, which pre-fills template + event.

### Dialog inputs
1. **Template**: Trainee · Staff · Training-specific
2. **Language**: English · Kiswahili (mirrors existing portal)
3. **Linked training event** (optional, required for "Training-specific"): dropdown of open `training_events`
4. **QR target**: 
   - If event selected → `https://<site>/consent/sign?event=<id>`
   - Otherwise → portal home (`/consent/sign`)
5. **Pre-fill** (optional): full name, admission/PF number, course/designation, date — left blank if not entered, so the form can be printed and hand-filled.
6. **Issue copies**: number of blank forms to print (1–100), for batch printing at events.

### PDF output (matches uploaded samples)
- A4, header with Coat of Arms + Polytechnic logo, ministry address block exactly as in the uploaded PDFs.
- Body text for each template lifted verbatim from your two uploaded PDFs (Trainee / Staff). The Training-specific template uses the trainee body but injects the event name, date, location, organizer, and the specific processing purposes for that event (pulled from `consent_purposes` + the event record).
- Signature block (Full name, ID/PF/Admission no., Course/Designation, Signature, Date) + DPO contact footer.
- **QR code** printed bottom-right of page 1 with caption "Scan to sign digitally / Chambua kusaini kidijitali" pointing at the chosen URL.
- Footer: Form version (e.g. `v1.0`), generation timestamp, and a unique form serial (UUID-short) so scanned-back forms can be tied to a record.
- Kiswahili variant uses the existing Swahili strings already in the consent flow.

### Tech approach (frontend only — no schema change needed)
- Generate the PDF **client-side** with `jspdf` + `qrcode` (lightweight, no edge function needed, no PII leaves the browser).
- Embed the existing logo assets already in `/public` (or add the coat of arms from the uploaded PDFs into `src/assets/`).
- File saved as `consent-form-<template>-<lang>-<timestamp>.pdf`.

### Capturing scanned-back paper forms (optional, recommended)
Reuses existing `submit-consent` edge function — admin uploads the scanned PDF/photo via a new "Upload signed paper consent" action; we store it in the existing private `consent-records` bucket under `scanned_form_path` (column already exists on `consent_records`) and create the record with `capture_method = 'paper_form'`. No DB change required.

### Files to add / change
- **New** `src/lib/consentFormPdf.ts` — PDF builder (3 templates, EN/SW, QR).
- **New** `src/components/PrintableConsentDialog.tsx` — dialog with template/language/event/prefill inputs.
- **Edit** `src/components/ConsentManager.tsx` — add header button + per-event "Print Form" button + paper-upload action.
- **Add** logo + coat-of-arms images under `src/assets/` (copy from uploaded PDFs).
- **Add deps**: `jspdf`, `qrcode`.

---

## Part 2 — Kenya DPA 2019 data residency

### What the law actually requires
Kenya's **Data Protection Act 2019 (s.48–50)** and the **Data Protection (General) Regulations 2021 (Reg. 39–43)** do **not** ban cloud hosting outside Kenya. Cross-border transfer of personal data is permitted when **any** of these apply:
- The destination country has comparable data-protection safeguards, **or**
- The data subject has given explicit consent, **or**
- Transfer is necessary for performance of a contract / public interest / legal claims, **or**
- It is covered by appropriate safeguards (e.g. standard contractual clauses, binding corporate rules).

A **local copy is only mandatory** for "strategic interests of the state" data categories listed by the Cabinet Secretary (currently: civil registration, health records of the population, education data of basic learners, certain land/tax data). The ODPC's 2023 guidance note clarifies that for these categories you must keep **a serving copy in a data centre located in Kenya**.

### How this affects the Data Guardian portal
Lovable Cloud (Supabase) runs in AWS regions outside Kenya by default. The data we hold:
- Complaints, DSARs, breach records, ROPA, training/consent records → personal data but **not** in the "strategic interests" list. Cross-border hosting is therefore lawful **provided** we satisfy one of the bases above (we rely on **consent** + **necessity for performance of a contract / legitimate institutional interest**) and we disclose it.
- **However** consent records covering trainees who are "basic learners" (i.e. minors / pre-tertiary) could arguably fall under the education-data carve-out. Nyamira National Polytechnic is TVET (post-secondary), so most data subjects fall outside that bracket — but a small number may not.

### Recommended actions (no code in this plan unless you approve them)
1. **Update Privacy Policy + Consent text** (already on the form) to explicitly disclose cross-border processing and name the processor (Lovable Cloud / Supabase / AWS region). This is a **content-only** change in `src/pages/PrivacyPolicy.tsx` and the consent text on the form.
2. **Add a "Data Residency" entry in the ROPA register** for each processing activity, with `cross_border_transfer = true`, `transfer_safeguards = "Explicit consent + SCCs with processor + ODPC notification on file"`. The schema already supports this.
3. **Local mirror for strategic-interest data**: We can add a scheduled edge function (`mirror-to-local`) that exports new consent + complaint + DSAR rows nightly to a **Kenya-hosted object store** (e.g. Safaricom Cloud, iColo, or any S3-compatible KE bucket you provide credentials for). I'd implement this **only if** you have or will procure a KE bucket — happy to add that as a follow-up.
4. **ODPC registration**: confirm the institution is registered as a Data Controller with ODPC and that the registration lists "cross-border transfer to cloud processor" — this is the cleanest legal cover.

I'm **not** changing infrastructure as part of this plan; I'll note these as next steps after the PDF generator ships, and we can tackle the mirror separately when you have a KE bucket.

---

## Out of scope for this plan
- Migrating Lovable Cloud to a KE region (not currently offered).
- Building the nightly local-mirror edge function (separate task, needs KE storage credentials).
- E-signing the printed PDF on screen (we already have that flow at `/consent/sign`).

## Acceptance
- Admin can open Consent Manager → "Generate Consent Form" → pick template/language/event → download a print-ready A4 PDF that matches the uploaded samples and carries a working QR code to the portal.
- Per-event "Print Form" button generates batch blank forms with the event QR pre-embedded.
- Admin can upload a scanned signed form against a training event and it lands in the private `consent-records` bucket linked to a new `consent_records` row with `capture_method = 'paper_form'`.
