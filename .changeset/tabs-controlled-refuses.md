---
'@human-kit/ui': patch
---

`Tabs.Root` with `controlledValue` now shows only the value that the parent gives. Before, a click or an arrow key moved the selection before the parent answered, and it stayed moved when the parent refused.

This changes what an app sees if it passes `controlledValue` and never sends the new value back: the tabs no longer move. Send the value from `onChange` down to `value`, or remove `controlledValue` and use `bind:value`.
