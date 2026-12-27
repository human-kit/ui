---
'@human-kit/ui': patch
---

Fix a drag of `Sortable` that was canceled when its list got new props. For example, `<Sortable.List {...column}>` with a new object for `column` during a drag registered the list again, and that canceled the drag.
