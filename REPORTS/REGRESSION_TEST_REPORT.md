# Regression Test Report

## Commands

```bash
npm run typecheck
for f in tests/*.cjs; do node "$f"; done
node tests/regression-fixes.cjs
```

## Results

- TypeScript typecheck: PASS
- Existing test files: PASS
- New regression test: PASS
- `git diff --check`: PASS

The new regression test covers actual-dose preservation, idempotent TNM cleanup, manual-stage preservation, listener lifecycle guards, and removal of the redundant admin read.

Firebase Emulator and Browser E2E were not available/configured in this run; no Production data was touched.
