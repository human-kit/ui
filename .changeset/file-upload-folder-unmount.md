---
'@human-kit/ui': patch
---

`FileUpload` does not send the files of a dropped folder when it goes away before the browser read the folder. Before, it started uploads that nobody could stop.
