---
'@human-kit/ui': patch
---

pr: #401

Fix the autoscroll of `Sortable` and `Kanban` on screens faster than 60 Hz. It moved a fixed distance in each frame, thus it went twice as fast at 120 Hz. The speed now goes by time and is the same as before at 60 Hz. A page that draws slowly keeps that speed too, down to 20 frames a second.
