---
'@human-kit/ui': patch
---

`TextArea` with `autoResize` does not move the page while the user writes a long text. It became
short for its measurement, and the browser moved the scroll position of the page up at each key.
