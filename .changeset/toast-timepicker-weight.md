---
'@human-kit/ui': patch
---

Lighter Toast and TimePicker. A page with a toast ships about 15 % less JavaScript (gzip), and a time picker about 5 % less.

- Toast.Close, Toast.Action and TimePicker.Trigger render their own `<button>` instead of a `Button.Root`, as the triggers of Select, Collapsible and Accordion already do. They keep `data-button-root`, `data-disabled`, `data-hovered`, `data-pressed`, `data-focused` and `data-focus-visible`, and call your event handlers as before. Toast.Close and Toast.Action no longer get a generated `id` when you pass none; TimePicker.Trigger keeps it.
- Toast.Viewport reads the locale of a `LocaleProvider` without the store runtime, and Toast.Provider tracks the heights of the toasts without a reactive map.
- Toast.Root measures its height from its `ResizeObserver` only, after the layout of the frame and before the paint, instead of forcing one more layout when it mounts.
