---
'@human-kit/ui': patch
---

`Tabs.Indicator`: `--active-tab-left` and `--active-tab-top` start inside the border of the list. With a border on `Tabs.List`, the indicator was off by the width of that border. If you subtracted the border in your own CSS, remove that correction.
