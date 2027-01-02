---
'@human-kit/ui': patch
---

`Accordion.Root` now shows the open panels of `value` and `bind:value` in the server HTML. Before, each panel was closed there, and the page opened the panel at hydration.
