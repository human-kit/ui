---
'@human-kit/ui': patch
---

When `Calendar.TriggerNext` or `Calendar.TriggerPrevious` goes to the last page that `minValue` and `maxValue` allow, the focus moves to the focused day. In the month view, it moves to the focused month. Before, the trigger became disabled and the focus went to the page, so a keyboard user lost their place. This is also for the triggers of `DatePicker` and `DateRangePicker`.
