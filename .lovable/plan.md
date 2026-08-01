# Bulk trainee consent import

Let the DPO register a whole class at once — paste or upload a roster, tick who consented, attach the scanned signed register — instead of each trainee signing on the site.

## 1. Import screen (new tab in Consent Records)

Two ways in, feeding the same review grid:

- **Upload** a `.csv` or `.xlsx` roster. Header auto-detection for: Full name, Admission number, Course, Department, Consent (Yes/No), Consent date, Consent method. A downloadable template makes this predictable.
- **Paste / type** rows directly into an editable grid (paste straight from Excel works).

Grid columns and controls:


| Column           | Behaviour                                                        |
| ---------------- | ---------------------------------------------------------------- |
| Full name        | required                                                         |
| Admission number | required, duplicate-checked                                      |
| Course           | free text                                                        |
| Department       | dropdown of the 8 official departments                           |
| Consent          | Yes/No checkbox per row, plus a "tick all" header control        |
| Consent date     | per row, defaults to a batch-level date                          |
| Consent method   | Signed Register / Online Form / Scanned Form / Digital Signature |
| Evidence         | inherited from the batch register, per-row override allowed      |


Batch header applies defaults to every row: department, course, consent date, consent method, purposes.

Validation before saving: name and admission number present, consent date not in the future, admission number not already in an active consent record (flagged as "existing — will skip" or "update"), rows with Consent = No are saved as records with no consent (so the DPO can chase them) rather than silently dropped.

## 2. Consent evidence (DPA 2019 requirement)

A ticked box alone is not a lawful record of consent, so every batch requires the **scanned signed class register** to be uploaded before saving. It goes to the private `consent-records` bucket, and every row in the batch links to it. The row-level evidence link is shown on the record detail view, on the citizen receipt, and in exports, so any single consent can be traced back to the page the trainee actually signed.

Batches with Consent = No rows still save, but those rows carry no evidence link and are marked not consented.

## 3. Purposes

Batch-level purpose checkboxes, pre-ticked with the trainee defaults (academic records, government reporting, photos & videos) and fully editable. The same purposes apply to every consenting row; withdrawal later still works per person and per purpose through the existing withdrawal flow.

## 4. Department exports

New export on the consent register: pick a department (or all) and download the signing list as CSV or PDF, showing name, admission number, course, consent yes/no, consent date, method, and evidence reference. Departments available:

```text
Agriculture & Environmental Studies      Business & Entrepreneurship
Building & Civil Engineering             Fashion Design & Cosmetology
Computing & Informatics                  Hospitality
Electrical & Electronic Engineering      Mechanical Engineering
```

The blank signing sheet for a department can also be printed from here, so the paper register you scan back in matches the import format exactly.

## 5. Result summary

After saving: "42 imported, 3 skipped (already on record), 2 errors" with a downloadable error CSV of the failed rows so they can be fixed and re-imported.

## Technical notes

- New `consent_batches` table (department, course, consent date, method, evidence file path, purposes, imported_by, counts) with admin/DPO-only RLS and the standard grants; `consent_records` gains a nullable `batch_id` plus `consent_method` and `evidence_path` columns and a `course` value carried alongside department.
- `capture_method` enum extended with `signed_register` and `online_form`.
- Import runs through a new `bulk-import-consent` edge function (admin/DPO guarded) so validation, duplicate detection, evidence linking and the audit-log entries all happen server-side in one transaction — the browser never inserts consent rows directly.
- Each imported row writes an `activity_log` entry referencing the batch, keeping the existing audit trail intact.
- Parsing uses the `xlsx` library for spreadsheets and a small CSV parser; the existing `jszip` dependency is reused for the export bundle.
- Retention: batch rows inherit the existing trainee retention policy and are picked up by the nightly purge sweeper unchanged.

## One thing to confirm during build

You chose to reuse the `department` field for course, but you also want exports grouped by the 8 official departments. Those are two different values, so the plan keeps `department` as the official picklist and stores the course name as a dedicated value on the record — a small addition, but it keeps department reporting clean. Because courses are quite many. But let the portal allow admin to upload the list of trainees then export the attendance for signing and reuploading as evidence