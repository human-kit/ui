---
'@human-kit/ui': patch
---

Lighter Toast, TimePicker and ComboBox. A page with a toast ships about 15 % less JavaScript (gzip), a time picker about 5 % less, and a combobox about 4 % less.

- Toast.Close, Toast.Action, TimePicker.Trigger and ComboBox.Trigger render their own `<button>` instead of a `Button.Root`, as the triggers of Select, Collapsible and Accordion already do. They keep `data-button-root`, `data-disabled`, `data-hovered`, `data-pressed`, `data-focused` and `data-focus-visible`, and call your event handlers as before. ComboBox.Trigger keeps `data-pending`, `aria-busy` and the announcement of a pending combobox. Toast.Close, Toast.Action and ComboBox.Trigger no longer get a generated `id` when you pass none; TimePicker.Trigger keeps it.
- A TimePicker without a `TimePicker.Clock`, and a field alone, no longer carry the code of the wheel. The wheel methods of the TimePicker context (`getWheelOptions`, `selectWheelValue`) work once a `TimePicker.Clock` is in the picker; before that, `getWheelOptions` returns an empty list.
- Toast.Viewport reads the locale of a `LocaleProvider` without the store runtime, and Toast.Provider tracks the heights of the toasts without a reactive map.
- Toast.Root measures its height from its `ResizeObserver` only, after the layout of the frame and before the paint, instead of forcing one more layout when it mounts.
