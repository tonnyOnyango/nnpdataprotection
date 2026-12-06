# Project architecture

- Keep bulk paper consent as a two-step pending-batch workflow: saving a roster never creates consent records, because only signed evidence and individual purpose choices establish consent.
- Generate signing registers client-side from saved batch snapshots, because the downloaded explanation and signing rows must match the batch later recorded.
- Authorize batch creation and finalisation in cloud functions using server-verified admin/DPO roles, because client-side controls alone cannot protect sensitive consent data.
- Route every consent-record insertion through validated cloud functions and deny direct authenticated inserts, because browser-side validation can be bypassed.
- Mark each consent purpose as consent-based or essential in the purposes table and only offer consent-based ones as register tick boxes, because essential processing must not depend on withdrawable consent.
- Publish only structured, non-free-text metadata from the public QR verification endpoint, because free-text fields can contain personal data.
