---
'@human-kit/ui': minor
---

`TimePicker` and `Clock` keep a typed time as typed when it is outside `minValue` and `maxValue`. Before, the picker changed the time to the nearest limit, so `23:00` became `17:00` and the input was never invalid. Now the segments get `aria-invalid`, the input gets `data-invalid`, and the picker publishes no value. The arrow keys, the `Home` key, the `End` key, and the wheels still stay in the limits.

A `value` or `defaultValue` that is outside the limits is no longer erased. Before, the picker set it to `null`, and the bound variable of the application lost the time. Now the picker shows the time, marks it invalid, keeps it in the binding, and does not call `onChange`.

The field and the wheel of `TimePicker` show the hour with the same text. Before, the field showed `9` and the wheel showed `09`. Now the locale and the hour cycle decide the text for both: `09` in the 24-hour cycle of `en-US`, and `9` in the 12-hour cycle.

New part: `TimePicker.Axis` draws a band across the columns of the wheel, as `Clock.Axis` does.
