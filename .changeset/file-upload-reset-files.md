---
'@human-kit/ui': patch
---

A reset of the form calls `onFilesChange` of `FileUpload` one time, with the `defaultFiles` that come back. Before, it called it with an empty list, and the page did not know about the files.
