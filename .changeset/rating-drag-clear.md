---
'@human-kit/ui': patch
---

Rating: a press on the star of the current value, followed by a drag, no longer clears the rating first. The value stays the same at the press. If the pointer moves to another value, the value follows it, with no change to 0 on the way. If the pointer comes up on the same value, the rating clears at the release, as before. A cancelled press does not clear the rating.
