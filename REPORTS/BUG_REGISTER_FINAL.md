# Bug Register Final

| Code | Result | Evidence |
|---|---|---|
| OC-01 | FIXED_PARTIALLY_VERIFIED | Actual dose is read and preserved without save-time recalculation. |
| OC-02 | FIXED_VERIFIED | 100 repeated TNM sync calls remain stable. |
| OC-03 | FIXED_VERIFIED | Manual standalone stage remains intact. |
| OC-04 | FIXED_PARTIALLY_VERIFIED | Duplicate key now includes week/protocol/postpone state; guard prevents re-entry. |
| OC-05 | FIXED_PARTIALLY_VERIFIED | IHC validates captured patient context. |
| OC-06 | NEEDS_CONFIRMATION | Access policy is not defined beyond current approved-user model. |
| OC-07 | BLOCKED | Canonical audit-log storage policy required before atomic rewrite. |
| OC-08 | FIXED_VERIFIED | Realtime listener lifecycle is explicit. |
| OC-09 | NEEDS_CONFIRMATION | Clinical Nx/Mx staging rules require verification. |
| OC-10 | FIXED_VERIFIED | Invalid grades excluded. |
| OC-11 | FIXED_VERIFIED | Invalid ranged dates excluded. |
| OC-12 | FIXED_VERIFIED | Assessment identity no longer collapses missing timestamps. |
| OC-13 | FIXED_VERIFIED | Missing Firestore dependency surfaces an error. |
| OC-14 | DEFERRED_TECHNICAL_DEBT | Multi-code ICD behavior requires product decision. |
| OC-15 | FIXED_PARTIALLY_VERIFIED | Regression suite added; emulator/E2E unavailable in this run. |
| OC-16 | DEFERRED_TECHNICAL_DEBT | Broader sink audit remains. |
| OC-17 | FIXED_VERIFIED | Redundant user read removed. |
| OC-18 | FIXED_PARTIALLY_VERIFIED | Targeted globals reduced; full modularization deferred. |
