---
'@human-kit/ui': patch
---

pr: #395

Fix `Mention.Highlight` over a `Mention.Input` in Chrome and Firefox. The layer counted the padding of the input as a scrollbar, thus a layer clipped to its content box cut the end of a token. For `Mention.Textarea`, the layer and the caret now give the room of a scrollbar to the side that has it, which is the left side in some right-to-left fields. The caret also counts a `scrollbar-gutter` when the text does not scroll.
