---
'@human-kit/ui': patch
---

Fix the suggestions of `Mention` when the `items` array of a trigger changes while they show, as when
the list of people loads after the user types `@`. They stayed empty, or showed the old items, until
the next key.
