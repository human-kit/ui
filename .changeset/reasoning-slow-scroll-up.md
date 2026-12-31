---
'@human-kit/ui': patch
---

pr: #396

Fix `Reasoning.Content` when the user scrolls up slowly while the run streams. A slow finger or small steps of a trackpad did not get out of the `threshold` in one step, and each new token pulled the text back to the end. Now a scroll up stops the follow at once, and a scroll down to the end starts it again. A change of layout, such as a step that closes, keeps the follow.
