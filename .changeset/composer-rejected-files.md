---
'@human-kit/ui': minor
---

pr: #297

Add `onReject` to `Composer.Root`. A file that does not match `accept` disappeared with no sign. The composer now announces it to screen readers, and `onReject` gets the files of a paste, a drop or the file picker that it did not take, each with `reason` and `message`.
