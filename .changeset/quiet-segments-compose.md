---
'@human-kit/ui': patch
---

pr: #403

DatePicker and DateRangePicker segments no longer keep the text of an IME composition.

In the three pickers, a segment now keeps the focus after a composition. It also ignores the keys of the composition, such as the arrows.
