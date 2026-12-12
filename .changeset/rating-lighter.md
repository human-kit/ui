---
'@human-kit/ui': patch
---

Rating: `Rating.Root`, `Rating.Label` and `Rating.Item` render without a props spread, and the items share one handler for their events instead of listeners per item, so a rating ships less code and costs less to mount. Attributes, keyboard, pointer, drag and touch behavior are unchanged.
