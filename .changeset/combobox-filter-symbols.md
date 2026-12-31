---
'@human-kit/ui': patch
---

pr: #394

`ComboBox`: a search for `^`, a backtick, `¨`, `´` or `·` showed every item, because the default filter removed these symbols as it removes accents. Now it shows only items that have the symbol. The filter still ignores a `·`, a `´` or a backtick inside a word, so `parallel` finds "Paral·lel" and `obrien` finds "O´Brien". A search for the symbol alone does not find those items.
