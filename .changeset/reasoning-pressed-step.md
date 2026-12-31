---
'@human-kit/ui': patch
---

pr: #396

Fix `Reasoning.Content` when the user opens a step while the run streams. The follow of the end took the step out of the view. Now the button that the user pressed stays in its place, and the follow stops. It starts again with the jump button, when the user scrolls down to the end, or when the user closes the step with the end in view or before it is fully open. A press that opens a popup, such as a popover, does not stop the follow.
