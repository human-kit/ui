---
'@human-kit/ui': patch
---

`Accordion`, `Collapsible` and `Reasoning` with Svelte before 5.39: a closed panel did not get `hidden`. Its padding stayed on screen, and with `forceMount` also its content. The panel gets `hidden` now. 1.23.1 and earlier have this fault.
