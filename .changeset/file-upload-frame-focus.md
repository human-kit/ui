---
'@human-kit/ui': patch
---

After a removal in a `FileUpload` in an iframe, the focus goes to the next file. Before, the component looked for the focus in the main document only.
