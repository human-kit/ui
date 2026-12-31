---
'@human-kit/ui': patch
---

pr: #294

Fix a warning of Svelte, `derived_inert`, in development. Chromium sends `focusout` to a button that has the focus while the button leaves the page, and the button then read its props, such as `disabled`. This occurred for `Button` and for the parts that render their own button, such as `Select.Trigger`, `Tabs.Tab`, `Link` and `Toast.Close`.
