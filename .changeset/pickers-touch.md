---
'@human-kit/ui': minor
---

Make it easy to show `DatePicker`, `DateRangePicker`, and `TimePicker` as a sheet on a phone.

- The three roots have the new prop `openOnTouch`. A finger on the input opens the panel, and the on-screen keyboard stays closed. A mouse, a hardware keyboard, and a screen reader use the segments as before.
- The triggers of the three pickers have a bindable `element`, as `Menu.Trigger` has. Give it to the `triggerRef` of a `Drawer`.
- `TimePicker.Root` and `Clock.Root` have the new prop `placeholderValue`: the time that the wheels show while there is no value. It becomes the value only when the user changes a wheel.
- The `children` snippet of `Calendar.Root` and of `DateRangePicker.Calendar` gets `range` and `isPickingEnd`. A sheet can show the two dates while the user selects them.
- Correct the wheels of `Clock` and `TimePicker` in a `Drawer`: a finger that dragged a wheel past its first item closed the drawer.
