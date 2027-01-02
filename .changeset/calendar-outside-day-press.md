---
'@human-kit/ui': patch
---

With `showOutsideDays`, a press on a day of the month beside selects that day. Before, the start of the press already changed the month, and the day went away under the pointer: the calendar showed the other month with no selection, and the focus went to the page. The focus now stays on the day in its own month.
