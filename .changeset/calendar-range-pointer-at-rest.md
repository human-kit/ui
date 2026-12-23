---
'@human-kit/ui': patch
---

`Calendar`, `DatePicker` and `DateRangePicker`: a pointer at rest does not change a range that the user selects with the keyboard.

- `Enter` ended the range on the day under the pointer. It now ends on the day with the focus, also after `PageUp` or `PageDown` puts another month under the pointer.
- A key that stays down on a day selects it one time.
