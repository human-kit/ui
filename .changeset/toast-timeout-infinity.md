---
'@human-kit/ui': patch
---

A toast with `timeout: Infinity` stays until a close, as with `0`. It closed at once before. A timeout of more than 24 days, which is the longest delay of a browser, also closed at once. Now it waits its full time.
