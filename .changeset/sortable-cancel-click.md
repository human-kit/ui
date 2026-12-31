---
'@human-kit/ui': patch
---

pr: #401

Fix the click that followed a cancelled drag of `Sortable` or `Kanban`. After `Escape`, the release of the pointer still clicked the item, or a button or a link in it. The same happened after a cancel from the code, after the window lost the focus, and after the root got `disabled`. None of these releases clicks now.

A call of `click()` in `onDragEnd` after a drop now goes through.
