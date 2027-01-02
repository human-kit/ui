---
'@human-kit/ui': patch
---

The segments of `TimePicker` stop at the last step that the wheel has. With `minuteStep={15}`, a typed `55` and the `End` key now give 45 minutes. Before, they gave 59, which is not a step: no option of the wheel was selected, and the next `ArrowUp` skipped 0.
