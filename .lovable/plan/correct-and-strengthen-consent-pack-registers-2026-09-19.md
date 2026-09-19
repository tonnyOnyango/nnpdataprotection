# Correct and strengthen consent-pack registers

The uploaded trainee pack shows three concrete problems: the QR verification labels it as Trainers/Staff, the footer overlaps, and the signing table has no vertical column walls. This update will correct those defects and make every person’s consent purpose-specific rather than bundled.

## 1. Correct cohort identity everywhere

- Use the batch’s stored cohort directly on the QR verification page instead of guessing from whether Course is filled.
- Show the saved batch reference rather than substituting the batch name.
- Use the selected title consistently throughout the summary, signing pages, preview, and verification details:
  - **Trainee Consent for Personal Data Processing**
  - **Trainer/Staff Consent for Personal Data Processing**
- Preserve data minimisation on the public QR page: no names, admission/PF numbers, signatures, or contact details.

## 2. Record separate purpose choices per person

- Replace the single Consent Y/N column with compact checkbox columns for each selected processing purpose.
- Use short labels **P1–P6** in the landscape grid and print a clear purpose key above it, preventing horizontal overflow with the six currently active purposes. (Should only appear when selected during pack creation)
- A tick means affirmative consent; a blank box means that purpose was not granted.
- Keep Signature and Date columns, with full vertical and horizontal borders around every cell.
- During signed-register upload, show the same purpose checkboxes for every person. Require at least one selected purpose for anyone marked as signed.
- Save only that individual’s selected purposes in their consent record. Unticked purposes are not treated as granted, and a person with no recorded signature remains pending rather than being recorded as a refusal.
- Add batch-row storage for each person’s selected purposes, protected by the existing admin/DPO access controls and service access required by the consent function.

## 3. Add reusable DPO details

- Add an admin/DPO-only portal setting for DPO name and contact information.
- In consent-pack creation, provide fields for DPO name, email, telephone, and optional office/address details.
- Load the saved defaults automatically, allow editing for the current pack, and provide an explicit option to save edits as the new defaults.
- Snapshot the chosen DPO details onto the pending batch so an older signed pack retains the exact contact information presented when consent was obtained.
- Print those details in the “Who is responsible” and withdrawal sections; do not publish personal DPO details beyond the generated pack unless deliberately entered for that purpose.

## 4. Reformat the printable pack

- Make **The Nyamira National Polytechnic** the strongest line in the letterhead while retaining the Ministry, State Department, postal address, and motto.
- Render the Polytechnic crest at its natural aspect ratio without cropping or distortion and keep it at print-quality size.
- Use the cohort-specific title above on the explanation and register pages.
- Add visible column walls and stable row heights suitable for handwriting.
- Repeat the table header and purpose key on continuation pages.
- Rebuild the bottom area as separate, non-overlapping zones: officer certification above, then a short legal/batch note, generation time, and page count below.
- Keep the QR, batch reference, signature/date fields, withdrawal information, and signed-evidence instructions clear and printable.

## 5. Kenya Data Protection Act, 2019 safeguards

- Keep consent voluntary, informed, specific, purpose-by-purpose, and withdrawable under sections 26 and 32.
- Continue listing sensitive personal data separately and do not imply that general signature consent automatically authorises sensitive-data processing.
- Preserve cohort-specific data minimisation and retention wording.
- Keep scanned evidence private, maintain the batch audit trail, and ensure verification exposes only non-personal batch information.
- Log DPO-default changes and purpose-specific signature recording for accountability.

## Technical details

- Update the consent PDF content, branding renderer, signing-table generator, pack preview, pending-batch download, and verification page/function.
- Extend `consent_batch_rows` with a purpose-choice array and `consent_batches` with a DPO-contact snapshot; add a protected singleton settings table for reusable DPO defaults. Include explicit grants, row-level security, and service access in the migration.
- Extend the finalisation request validation to accept a row-to-purpose map, validate every purpose against the batch’s allowed purposes, and write only those choices to `consent_records.purposes`.
- Update the signature-recording screen to collect per-person purpose choices and preserve unsigned rows for later follow-up.
- Add regression coverage for cohort verification, invalid/out-of-batch purpose rejection, and purpose-specific record creation.
- Generate trainee and trainer/staff sample PDFs, render every page to images, and inspect titles, crest, table borders, wrapping, footer separation, QR content, and continuation pages before completion.