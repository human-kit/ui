---
'@human-kit/ui': patch
---

`Mention.Input` and `Mention.Textarea` no longer write their own text over a value that your code gives to the element right after a native edit, such as `document.execCommand('cut')`. A plain field with `bind:value` keeps that value too.
