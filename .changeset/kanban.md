---
'@human-kit/ui': minor
---

Add `Kanban`: a board of columns with cards, on `Sortable`. Its parts are `Root`, `Board`, `Column`, `ColumnHeader`, `CardList`, `Card`, `CardHandle`, `Overlay` and `MoveTargets`. The user moves a card in its column or to a different column, and moves a column by its header, with a mouse, a finger or the keyboard. A column takes `accepts`, `maxCards` (a limit of the work in progress, with `data-full`) and `locked`. Bind `columns`, an array of `{ id, cards }`, or use `onMove` with `controlledColumns` and `applyKanbanMove`. `Sortable` gets three changes for nested lists: a press on an inner item starts the drag of that item, a list that refuses the item gives the pointer to the list around it, and `Sortable.Handle` gets `delayTouch`.
