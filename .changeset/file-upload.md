---
'@human-kit/ui': minor
---

Add `FileUpload`: a list of files with progress, errors, retry, cancel and remove. It has limits of type, size and count with a reason for each file, previews, folders, paste, a value for a form, and files that are already on the server. You give the function that sends a file.

`Dropzone` has a new `onFiles`, which receives all of the files before `accept` and `multiple` apply, and it now has a page in the docs.
