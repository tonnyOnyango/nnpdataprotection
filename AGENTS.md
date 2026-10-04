# Project architecture

- Keep bulk paper consent as a two-step pending-batch workflow: saving a roster never creates consent records, because only signed evidence and individual purpose choices establish consent.
- Generate signing registers client-side from saved batch snapshots, because the downloaded explanation and signing rows must match the batch later recorded.
- Authorize batch creation and finalisation in the cloud function using server-verified admin/DPO roles, because client-side controls alone cannot protect sensitive consent data.