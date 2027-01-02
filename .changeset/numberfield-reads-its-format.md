---
'@human-kit/ui': patch
---

`NumberField` reads each text that it writes. Before, an edit was lost in a price of some locales, for example `€ 1.234,00` in Austria or a price in dirhams. An edit was also lost in a number with a long unit name, for example `1 minute`. The field now also reads the minus signs of typography from a paste (`−5` became `5`), the full-width decimal point, and the digits of `numberingSystem`. A compact number such as `1.3K` is not valid as typed text, because it became `1`.
