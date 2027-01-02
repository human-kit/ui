---
'@human-kit/ui': patch
---

The arrow keys on an empty year in `DatePicker.Input` and `DateRangePicker.Input` start from the year of the user. Before, they used the year of UTC, which is a different one for some hours around 1 January.
