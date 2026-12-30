---
'@human-kit/ui': patch
---

Fix `Scheduler`: a finger that takes a resize handle some pixels inside the edge no longer makes the edge jump or lag. The edge moves by the distance of the finger, as an event does when it is moved.
