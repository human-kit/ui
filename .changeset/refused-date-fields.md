---
'@human-kit/ui': patch
---

fix: with `controlledValue`, the fields of `DatePicker` and `DateRangePicker` show the value of the parent after it refuses a change. They kept the date of the user. The open calendar goes back too. A parent that takes each change no longer breaks the typing: the second digit of a month was lost, and an empty part cleared the other ones. In `TimePicker`, a number whose first digit the parent refuses can be typed to its end. A `Calendar` with a binding goes back to the old value when its parent keeps it.
