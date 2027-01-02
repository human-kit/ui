---
'@human-kit/ui': patch
---

`NumberField` reads the digits of each script in each locale. Before, it removed the digits that the locale does not use: `1٣` became `1` in English.
