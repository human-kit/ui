---
'@human-kit/ui': patch
---

`Dropzone` and `FileUpload` take each file with `accept="*/*"`, as the picker of the browser does. Before, they refused all of them.
