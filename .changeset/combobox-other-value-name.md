---
'@human-kit/ui': patch
---

`ComboBox`: the input no longer shows the name of a different value. When your code changed `value` while the list was closed, and `items` did not have the new value, the input kept the name of the value before. A blur also put that name back. The input now shows the name of an option that was in the list before. For a value without a known name, the input is empty until its item comes, as at the start.
