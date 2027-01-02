---
'@human-kit/ui': patch
---

`CheckboxGroup` follows a `value` that is `undefined` at the start and comes later, for example with
the data of the page. It also follows an array that changes in place, such as `value.push('red')`.
It ignored the two before, with `bind:value` too.
