---
'@human-kit/ui': patch
---

`FileUpload` stops the upload of a file that the parent takes out of `files`, and the next file starts. Before, that upload went on, and it kept one of the places of `concurrency`.
