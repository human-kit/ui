---
'@human-kit/ui': patch
---

`Composer`: `toHTML`, and the server render of `Composer.Content`, always keep the text of a link out of the attributes of its tag. `fromMarkdown` and a paste of HTML read a long text with many openers and no closers in a time that grows with its length, and a very deep nest of quotes or lists gives no error.
