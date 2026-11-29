# Changelog

## Unreleased — full remediation

- Preserved manually entered chemotherapy doses during new-cycle save.
- Made generated TNM suffix cleanup idempotent and preserved standalone manual stages.
- Added week/protocol-aware cycle duplicate matching and a re-entry guard.
- Added patient realtime listener unsubscribe and generation protection.
- Added IHC patient-context validation.
- Validated toxicity dates and CTCAE grades; prevented assessment-key collisions.
- Surfaced missing Firestore state in toxicity analytics.
- Removed an unused admin user read.
- Added `tests/regression-fixes.cjs` and remediation reports.
