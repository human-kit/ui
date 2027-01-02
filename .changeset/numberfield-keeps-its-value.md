---
'@human-kit/ui': patch
---

`NumberField` keeps its value when the focus only passes through it. Before, a value with more digits than the format shows (`1234.56789` as `1,234.568`) was rounded at the blur, with an `onChange` that no user asked for. A compact `1.2K` became `1`.
