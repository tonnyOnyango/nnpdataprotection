# Under-18 consent and safer hosting

## Goal
Add a privacy-minimising guardian-consent workflow to the trainee signing register and explain the highest-value security and Kenya data-protection improvements, without claiming the portal can guarantee full legal compliance.

## Build
- Add an under-18 checkbox to each trainee roster row; keep it off for trainers. Do not collect a minor's full date of birth or a guardian's ID by default.
- Print a clearly marked under-18 indicator and a separate, per-trainee guardian-signature annex with guardian name, relationship, signature and date fields. Keep the main consent explanation and selected-purpose boxes unchanged.
- When staff record returned signatures, require guardian name, relationship and confirmation that the guardian signed the attached scan for every marked minor. Save only those minimal fields, the under-18 flag and a reference to the same private scan; do not create or upload extra ID documents.
- Enforce the same requirements in the server-side batch finalisation function. For online consent, use an under-18 declaration instead of collecting date of birth, enforce guardian details/signature server-side, and clean up already-uploaded signatures if later validation or saving fails.
- Apply equivalent under-18 and guardian-evidence checks to manual scanned-form uploads, so that route cannot bypass the workflow.
- Add focused tests for required guardian evidence and minimal-data behavior, plus run the existing checks and inspect a generated trainee register.

## Safer processing and hosting guidance
- Provide a short prioritized checklist separating controls we can implement in the portal from actions the Polytechnic must verify: age/guardian authority procedures, child-friendly notice and best-interests review, lawful basis by purpose, DPIA, ODPC registration, processor contracts, breach response, retention/deletion across live data and archives, and staff access/MFA.
- Verify deployment region and the location of database, file storage, functions, logs, backups and replicas from current provider records; current connection metadata alone is not enough to prove where every copy is held. Review processor/subprocessor terms and transfer safeguards before making privacy-notice claims.
- Keep consent evidence private, validate upload type and size at storage as well as in the interface, limit access to authorised DPO/admin roles, and avoid collecting guardian identity documents unless the DPO documents a necessity.
- Explain that Kenya's localisation rule applies to the processing categories specified in General Regulations regulation 26, rather than automatically to all education data; assess whether any actual portal processing falls within those categories. Cross-border transfers need their own documented safeguards and legal assessment.

## Legal reference points
Use the Kenya Data Protection Act, 2019 (especially sections 25, 30–33 and 48–50), the Data Protection (General) Regulations, 2021 (especially regulations 19, 24–28), and the ODPC education-sector guidance. Section 33 requires guardian consent and protection of a child's rights and best interests, with age-verification and consent mechanisms; the precise procedure and lawful basis need DPO/legal review for each purpose. [Act](https://new.kenyalaw.org/akn/ke/act/2019/24/eng%402022-12-31) · [General Regulations](https://www.odpc.go.ke/wp-content/uploads/2024/03/THE-DATA-PROTECTION-GENERAL-REGULATIONS-2021-1.pdf) · [ODPC education guidance](https://www.odpc.go.ke/wp-content/uploads/2024/02/ODPC-Guidance-Note-for-the-Education-Sector.pdf)

## Technical details
- Reuse the existing `consent_records` minor and guardian fields; add only the missing minor flag on saved roster rows, through the Lovable Cloud migration workflow.
- Keep the existing two-step pending-batch process and server-verified admin/DPO authorization.
- Do not store the guardian's handwritten signature as a separate file: it remains in the private scanned register already attached as consent evidence.
- Current inspected state: the consent evidence bucket is private, but it has no configured file-size or MIME-type restriction; the online form collects date of birth and offers a guardian ID field; bulk paper batches do not yet carry a minor flag or enforce guardian details at finalisation. Hosting region for every service and copy remains unverified.
