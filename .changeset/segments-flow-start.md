---
'@human-kit/ui': patch
---

Date and time inputs: in a right-to-left page, the segments stay at their side of a wide group in Chrome 161. That version computes `justify-content: flex-start` as `flow-start`.
