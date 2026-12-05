---
'@human-kit/ui': patch
---

`Switch`, `Checkbox`, `CheckboxGroup` and `RadioGroup` ship less code. Their parts render without a prop spread or template attributes on the client: one effect per element applies the attributes and the props, as `Toggle` does, so an app with a switch or a checkbox no longer pulls the attribute, class and style handling of Svelte into its bundle. The server renders the same markup, and the behavior is unchanged.

A `RadioGroup` keeps its registry of radios in a plain map with one signal, rather than a reactive map. On the server, a `Switch`, `Checkbox`, `CheckboxGroup`, `RadioGroup` or `Toggle` now renders the `checked`, `indeterminate`, `value` or `selected` state that its parent passes, rather than the default one.
