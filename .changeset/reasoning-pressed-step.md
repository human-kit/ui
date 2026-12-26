---
'@human-kit/ui': patch
---

Fix `Reasoning.Content` when the user opens a step while the run streams. The follow of the end took the step out of the view. Now the button that the user pressed stays in its place, and the follow stops when the new part goes below the view.
