---
name: Records Keeping Modules
description: Consent records, ROPA register, and data breach register for Kenya DPA 2019 compliance
type: feature
---
Three admin tabs in /admin: Consent, ROPA, Breaches.

**Consent**: Public route /consent/sign?event=<id> with bilingual EN/SW form, react-signature-canvas signature, multi-purpose checkbox list. Submission goes through `submit-consent` edge function (Zod-validated, stores PNG in private `consent-records` bucket, inserts row). Admin can also create training_events (gives QR/copyable link), view records with signed URLs, and withdraw consent (records reason + audit).

**ROPA** (Section 28): Editable register, pre-seeded with complaints, DSAR, student records, payroll, CCTV, training. Annual review tracking via next_review_at; "due soon" if <30 days, "overdue" if past. ClipboardCheck button marks reviewed and bumps next review by 1 year.

**Breaches** (Section 43): Auto-numbered BR-YYYY-NNNN. 72-hour ODPC deadline computed from discovered_at. Red badge when overdue, amber when <24h. Severity high/critical auto-flags reportable_to_odpc. Status flow: open -> investigating -> contained -> closed.

**Storage**: Private buckets `consent-records` and `breach-attachments`. Anyone can upload to consent-records (signing endpoint), only admin/DPO can read.

**Tables**: training_events, consent_purposes (lookup, bilingual), consent_records, ropa_entries, breach_records, breach_attachments. Enums: consent_status, consent_capture_method, data_subject_role, legal_basis, breach_severity, breach_status, breach_type.
