# Rollback Guide

The pre-remediation state is preserved by branch `fix/full-remediation-checkpoint`.

To inspect the checkpoint:

```bash
git diff fix/full-remediation-checkpoint..HEAD
git switch fix/full-remediation-checkpoint
```

Do not reset or delete the current branch until the changes have been reviewed and the working tree is backed up.
