---
'@human-kit/ui': minor
---

Add `Mention`: suggestions at a trigger in a text field, for example `@` for people and `#` for topics. Its parts are `Root`, `Input`, `Textarea`, `Highlight`, `Popup`, `List`, `Item`, `Empty` and `Loading`. Each trigger has its own rules (`boundary`, `maxLength`, `allowSpaces`) and its own `items`: an array, or a function that can give a promise, with a debounce and no stale answers. The field writes its value with a stable markup, `@[Ana Gómez](user:42)`, through the pure helpers `serializeMentions` and `parseMentions`. `Mention.Highlight` draws the tokens behind a textarea, and `atomicDelete` deletes a token in two steps. The core is independent of the host: a rich text editor can connect its own `MentionHostAdapter`.
