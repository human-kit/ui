---
'@human-kit/ui': patch
---

`NumberField` keeps all of the decimal digits that `maximumFractionDigits` permits. Before, it kept 12 of them: with 18 digits, `0.0000000000001` became `0`. A step smaller than `1e-12` now also works.
