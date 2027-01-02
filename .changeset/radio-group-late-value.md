---
'@human-kit/ui': patch
---

`RadioGroup` follows a `value` that is `undefined` at the start and comes later, for example with
the data of the page. It ignored that value before, with `bind:value` too.
