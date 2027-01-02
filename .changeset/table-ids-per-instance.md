---
'@human-kit/ui': patch
---

Write no id two times when a page has more than one `Table` or `DataGrid`. The text that describes a row without selection had the same id in each table. A screen reader then read the text of the first table, which can be in a different language.
