---
'@human-kit/ui': patch
---

Separator: renders without a props spread and handles its events through one shared handler, so each separator ships less code and costs less to mount. Attributes, keyboard and pointer behavior of the plain separator and of the splitter (`value`) are unchanged.
