---
'@human-kit/ui': patch
---

Fix `Shimmer.Elapsed` in a `Reasoning.Step` with no `duration` and no times. It went to `0s` when the
step ended, and it counted the time that the step waited before its run. It now counts each run from
its start and keeps the last value, as it does in the trigger.
