---
'@human-kit/ui': patch
---

`ComboBox`: a search for `^`, a backtick, `¨`, `´` or `·` showed every item, because the default filter removed these symbols as it removes accents. It now removes only the marks on a letter.
