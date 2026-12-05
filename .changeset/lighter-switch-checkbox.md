---
'@human-kit/ui': patch
---

`Switch`, `Checkbox`, `CheckboxGroup`, `RadioGroup` and `ToggleGroup` ship less code. Their parts render without a prop spread or template attributes on the client: one effect per element applies the attributes and the props, as `Toggle` does, so an app with a switch or a checkbox no longer pulls the attribute, class and style handling of Svelte into its bundle. The server renders the same markup, and the behavior is unchanged.

A `RadioGroup` and a `ToggleGroup` keep their registry in a plain map with one signal, rather than a reactive map. On the server, a `Toggle` now renders the `selected` state that its parent passes, rather than the default one.
