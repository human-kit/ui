---
'@human-kit/ui': patch
---

Fix the wheels of Clock and TimePicker when no style limits their height, for example in a project without Tailwind. The wheel became higher in each frame, without end. It now keeps the height of its content.
