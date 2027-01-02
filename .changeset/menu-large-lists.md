---
'@human-kit/ui': patch
---

A menu with many items is faster. A key, or a row that the pointer goes over, now runs two items and not all of them. A change of all the items reads the menu one time and not one time for each item: with 10,000 items, it took many seconds.
