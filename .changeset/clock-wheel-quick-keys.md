---
'@human-kit/ui': patch
---

Fix the wheels of Clock and TimePicker in Safari when the user presses the arrow keys quickly. The wheel went back to a value that it was passing. Each key now counts. A scroll that a key or a click starts ends on its value, and a finger or the mouse wheel takes control at any time.
