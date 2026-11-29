# ONCOCARE Full Fix Report

Date: 2026-09-30

## Summary

This remediation changed the dose save flow, TNM normalization, cycle duplicate matching, patient write-context guards, listener lifecycle, IHC/audit atomicity, toxicity validation, analytics error state, safe option rendering, and a redundant admin read.

## Verification

- `npm run typecheck`: PASS
- Existing `tests/*.cjs`: PASS
- `tests/regression-fixes.cjs`: PASS
- `git diff --check`: PASS

## Status

| Code | Status | Notes |
|---|---|---|
| OC-01 | FIXED_PARTIALLY_VERIFIED | New-cycle save no longer recalculates after reading actual dose; browser persistence not run against Firebase emulator. |
| OC-02 | FIXED_VERIFIED | TNM suffix cleanup is idempotent in regression test, including spaced legacy format. |
| OC-03 | FIXED_VERIFIED | Standalone manual stage is preserved in regression test. |
| OC-04 | FIXED_PARTIALLY_VERIFIED | Matching includes date, cycle, postpone state, week and protocol; double-submit guard added. |
| OC-05 | FIXED_PARTIALLY_VERIFIED | IHC context is captured/checked; other flows need emulator/E2E coverage. |
| OC-06 | NEEDS_CONFIRMATION | Existing rules intentionally permit approved users to read patients; ownership/tenant policy is not defined. |
| OC-07 | BLOCKED | Batch/transaction migration requires deciding whether parent and subcollection logs are both canonical. |
| OC-08 | FIXED_VERIFIED | Listener unsubscribe, generation guard and logout state clearing added. |
| OC-09 | NEEDS_CONFIRMATION | Medical staging rules for Nx/Mx require verified clinical policy; no new inference added. |
| OC-10 | FIXED_VERIFIED | Only integer CTCAE grades 1–5 enter KPI aggregation. |
| OC-11 | FIXED_VERIFIED | Date filtering now requires ISO `YYYY-MM-DD` when a date range is active. |
| OC-12 | FIXED_VERIFIED | Stable assessment ID or array-index fallback prevents same-day collisions. |
| OC-13 | FIXED_VERIFIED | Missing Firestore connection now reports an error instead of false empty data. |
| OC-14 | DEFERRED_TECHNICAL_DEBT | ICD matching remains compatible with current data; multi-code policy needs product confirmation. |
| OC-15 | FIXED_PARTIALLY_VERIFIED | Added source/runtime regression coverage; Firebase Rules and browser E2E require isolated emulator setup. |
| OC-16 | DEFERRED_TECHNICAL_DEBT | TNM option values are constants today; broader HTML sink audit remains. |
| OC-17 | FIXED_VERIFIED | Removed unused `getDoc()` in `adminToggleVip`. |
| OC-18 | FIXED_PARTIALLY_VERIFIED | Reduced listener/global race risk in touched flows without a full architectural rewrite. |

## Not performed

No Production Firebase reads/writes, deployment, migration, or clinical staging-rule changes were performed.
