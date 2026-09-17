# Two-step signing register: upload list, print, sign, upload back

Today the bulk import does everything in one sitting: you must have the scanned signed register in hand at the same moment you upload the trainee list. This splits it into the real-world sequence.

```text
1. Upload trainee list  ->  saved as a PENDING batch
2. Download register    ->  page 1 = what they are consenting to, page 2+ = signing rows
3. Class signs on paper
4. Reopen the batch     ->  tick who signed, attach the scan
5. Signed rows become consent records; unsigned stay pending for follow-up
```

## Step 1 — Save the list as a pending batch

In the existing bulk import dialog, a new primary action: **Save list and get register**.

- Saves the batch details (name, cohort, department, course, purposes, date) and every valid row.
- No scanned evidence required at this stage.
- The batch is marked *Awaiting signatures* and gets a reference number shown on the register.
- Rows that already have a consent record are still flagged before saving.

## Step 2 — The unsigned register

Downloaded from the pending batch (the current branded landscape sheet, unchanged in look), always including the explanation pages before the signature grid:

- Who the data controller is and how to reach the Data Protection Officer.
- What personal data is collected, and sensitive data listed separately with its own consent line so it is never bundled.
- The exact purposes being consented to, listed one by one.
- Legal basis (consent, s.32 DPA 2019), how long records are kept, and the right to withdraw at any time.
- Data subject rights and the QR code to verify the pack or withdraw later.
- A declaration above the grid: signing means they have read the explanation.
- Grid columns: #, Full name, Admission/PF number, Course or Department, Consent Y/N, Signature, Date.
- Batch reference and page numbers on every page so the scan can be matched back.
- Always allow downloads per department and even per course

## Step 3 — Pending batches list

A new **Awaiting signatures** section on the Consent Records screen showing each pending batch with cohort, scope, people count, date created and days waiting, with actions: download register, record signatures, delete (before any signatures are recorded).

## Step 4 — Record the signed register

Opening a pending batch shows the saved people with a Signed / Not signed toggle per row, plus "tick all signed", and requires the scanned register (PDF or image, max 15 MB) before saving.

- Signed rows become full consent records linked to the batch and the scan, with consent date and method.
- Unsigned rows stay pending in the batch so you can chase them and upload a second sheet later; nothing is recorded as a refusal.
- A batch closes automatically once no one is left pending; partially signed batches stay open and show "12 of 40 signed".
- Every action (list saved, register downloaded, signatures recorded) is written to the consent activity trail with who did it and when.

## Kenya DPA 2019 compliance points covered

- Informed consent: the notice is physically attached to the sheet they sign (s.32).
- Specific and unbundled: purposes itemised; sensitive categories consented to separately (s.44).
- Evidence of consent: scanned signed register stored privately and linked to every record it created.
- Withdrawal: QR on every page leading to the public withdrawal page, no account needed.
- Retention: retention period stated on the notice and governed by existing retention policies.
- Accountability: full audit trail of the batch lifecycle.

## Technical notes

- Migration: add `status` (`awaiting_signatures` / `partially_signed` / `completed`), `cohort`, and `reference` to `consent_batches`; new `consent_batch_rows` table (batch_id, full_name, id_number, course, department, signed flag, consent record id, timestamps) with GRANTs and admin/DPO RLS mirroring `consent_batches`, plus service-role access for the edge functions.
- New edge function action to save a pending batch and its rows; extend `bulk-import-consent` with a `finalise` action that converts signed rows into `consent_records` and updates batch status in one transaction-like pass.
- Frontend: `BulkTraineeImportDialog` gains the save-pending path; new `PendingBatchesCard` and `RecordSignaturesDialog` on the Consent Records tab; `attendanceSheetPdf` always forces `includeSummary` and prints the batch reference for pending-batch downloads.
- Audit entries reuse `consent_pack_audit` via `logConsentAudit` with new event types `batch_pending_saved`, `register_downloaded`, `signatures_recorded`.