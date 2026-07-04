---
name: Retention and Erasure Model
description: Data-minimization architecture — closed cases exported to ZIP and purged; citizens can self-erase from tracking pages
type: feature
---
Portal treats the DB as a short-lived workflow queue, not long-term storage.

Tables: `retention_policies` (per-entity live_retention_days + after_close_days, seeded for complaints/dsar_requests/consent_records/breach_records/activity_log), `purge_audit` (tamper-evident: entity_type, entity_id, reference, archive_path, sha256, purged_by_email, trigger).

Bucket: private `case-archives`. Admin/DPO can read; only service role writes.

Edge functions:
- `admin-bulk-purge` (admin/DPO): body {entity, ids?|closed_before, dry_run}. Builds ZIP (JSON + CSV + README), uploads to `case-archives`, deletes rows, inserts purge_audit lines, returns 7-day signed URL.
- `citizen-erasure` (public): body {entity: 'complaint'|'dsar', reference, email}. Verifies email matches record, deletes row + related attachments/followups/feedback for complaints, logs to purge_audit with trigger='citizen_erasure'. Never discloses which check failed.

UI:
- Admin: new "Retention" tab in AdminDashboard renders `RetentionManager` (admin-only). Shows policies table, dry-run preview count, destructive "Export & purge" flow with confirmation, download signed URL after success, last-50 audit log.
- Public: `RightToErasureButton` on TrackComplaint + TrackDSAR triggers `citizen-erasure`.

QR codes in `PrintableConsentDialog` always point to `https://nnpdataprotection.lovable.app/consent/sign[?event=<id>]` so citizens never need accounts.

Privacy Policy discloses cross-border processing (Lovable Cloud/Supabase/AWS), the retention windows above, DPA 2019 s.48-50 lawful bases, and links to self-serve erasure.

Not yet built: scheduled sweeper (pg_cron), PDF (not just JSON+CSV) case files, KE-hosted local mirror, form-minimization pass on complaint/DSAR/consent submission forms.