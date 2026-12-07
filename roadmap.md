# Deployment and reset

- [x] Publish the updated Polytechnic crest.
- [x] Grant sysadmin@nyamirapoly.ac.ke full admin and DPO access.
- [x] Run the protected portal reset and retain its archive.
- [x] Verify complaints, consents, and events are empty while accounts and policies remain.

# Paper consent registers

- [x] Save trainee/trainer rosters as pending, not as consent records.
- [x] Print cohort-specific branded registers with individual purpose boxes, column walls, DPO contact and verification QR.
- [x] Require signed evidence and purpose choices before creating consent records; leave unsigned people pending.
- [x] Review trainee/trainer print pages and continuation layout.

# Under-18 consent and hosting safeguards

- [x] Add a minimal under-18 roster flag and guardian-signature annex without collecting birth dates or guardian IDs by default.
- [x] Require guardian details and signed-evidence confirmation for paper, online, and scanned consent records.
- [x] Validate consent submissions and optional purposes on the server; prevent direct authenticated consent-record inserts.
- [x] Restrict consent evidence to private PDF/image uploads with a 15 MB storage cap.
- [x] Add focused tests for the under-18 evidence and data-minimisation rules.
- [ ] Institution to verify live storage, backup, function, and log regions, processor contracts, retention schedules, and guardian-authority procedure; these facts are not exposed by the app preview.
- [ ] DPO to approve retention/deletion rules before extending deletion across archives, stored evidence, and backups; no deletion policy was changed in this implementation.
