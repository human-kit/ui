---
'@human-kit/ui': patch
---

pr: #410

`Mention.Highlight`: at the end of a long text in a `Mention.Input`, the tint of a token stays on its letters in WebKit. WebKit lets an input scroll past its last character, to show the caret there (2 px on a Mac), and the highlight stopped that much short. 1.23.0 and earlier versions had this fault.
