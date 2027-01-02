---
'@human-kit/ui': patch
---

`Mention.Highlight` keeps the element of each mention while the user types before it. It made all of
them again at each key, so an animation of a mention played again, and a long text with many mentions
was slow.
