---
'@human-kit/ui': minor
---

Add `Sortable`: drag and drop for lists. Its parts are `Root`, `List`, `Item`, `Handle`, `DropIndicator` and `Overlay`. An item moves to a new position in its list, or to a different list, with a mouse, a pen, a finger or the keyboard. The lists take constraints: `accepts`, `maxItems` and `disabled`. A drag scrolls the nearest container near an edge, and `Escape` cancels it. The keyboard picks up an item with `Space` or `Enter`, moves it with the arrows, also across lists, and keeps the focus on it after the drop. A polite live region says each step in the locale. Bind `items` on each list, or use `onMove` with `controlledItems` and `applySortableMove`.
