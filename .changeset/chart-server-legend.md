---
'@human-kit/ui': patch
---

pr: #290

Fix `Chart.Rule`: a chart from a server now has the text of `compare` in the names of the points also when the rule comes after the mark. Before, the names in the HTML of the server did not have that text.
