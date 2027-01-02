---
'@human-kit/ui': patch
---

`Field.Control` follows a `value` that is a file. The field saw no difference between two files, thus
the error of the first one stayed after the user chose a different one.
