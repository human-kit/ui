# Sortable Root

## API reference

### Sortable.Root

Name: `Sortable.Root`  
Description: Holds the drag, the keyboard and the announcements of one or more lists. It makes a `div`, and the lists go inside it. The component is headless: it sets no visual style.

| Prop              | Type                                                                    | Default     | Description                                                                 |
| ----------------- | ----------------------------------------------------------------------- | ----------- | --------------------------------------------------------------------------- |
| `id`              | `string`                                                                | `generated` | A stable id for the internal ARIA ids. Give one on a server.                |
| `onMove`          | `(details: SortableMoveDetails) => void`                                | `undefined` | The component calls it when an item moves to a new position.                |
| `onDragStart`     | `(details: SortableDragStartDetails) => void`                           | `undefined` | The component calls it when the user picks up an item.                      |
| `onDragEnd`       | `(details: SortableDragEndDetails) => void`                             | `undefined` | The component calls it at the drop or at the cancel of a drag.              |
| `controlledItems` | `boolean`                                                               | `false`     | The component does not write a move into the bound `items` of the lists.    |
| `disabled`        | `boolean`                                                               | `false`     | Disables each drag.                                                         |
| `dragThreshold`   | `number`                                                                | `5`         | The distance in pixels that a mouse, a pen or a handle moves before a drag. |
| `touchDelay`      | `number`                                                                | `250`       | The time in milliseconds that a finger stays on an item without a handle.   |
| `autoScroll`      | `boolean`                                                               | `true`      | Scrolls the nearest container around the lists and the window near an edge. |
| `haptics`         | `boolean`                                                               | `false`     | Vibrates the device for a short time at a touch pick-up, where it can.      |
| `dropAnimation`   | `boolean \| { duration?: number; easing?: string }`                     | `false`     | Slides the items to their new places after a drop, a cancel or a menu move. |
| `instructions`    | `string`                                                                | `localized` | The keyboard instructions for a screen reader.                              |
| `getAnnouncement` | `(details: SortableAnnouncementDetails) => string \| null \| undefined` | `undefined` | Makes the text of an announcement. Undefined gives the default text.        |
| `class`           | `string`                                                                | `undefined` | The CSS class names of the root.                                            |
| `element`         | `HTMLDivElement \| null`                                                | `null`      | A bindable reference to the root element.                                   |
| `context`         | `SortableRootContext`                                                   | `undefined` | A bindable reference to the context.                                        |
| `...restProps`    | `HTMLAttributes<HTMLDivElement>`                                        | `-`         | The other attributes go to the root element.                                |

The root shows `data-dragging` during a drag and `data-disabled` while it is disabled.

The item of a pointer drag aims, not the pointer: the target is the list that the item covers most. An item over no list aims at the nearest list inside the area of the lists. A release with the item outside that area, or over a list that refuses the item, is a cancel. `onMove` and `onDragEnd` come before the page changes: read the positions of the items there, and again after `await tick()`, to animate a move yourself. `onDragEnd` gives `dropRect`, the last rect of the overlay or of the item on the screen, also at a cancel. It is null for a move without a drag (`moveItem`).

The root measures the items at the pick-up. A measure is the box of the layout. The `transform` of the item itself does not count, for example an animation of your own after the last drop. The `translate` property and a transform around the item still count.

A list can move during a drag, for example a centered list that gets longer. The root reads the position of each list again. The target, the line and the item of the drag go with the lists. When a list moved since the last change of the target, the next change waits. The pointer first moves as far as the list did, at most one step. Thus the target cannot go back and forth.

### Context utilities

Name: `getSortableRootContext` / `useSortableRootContext`  
Description: The context of the root, for a part of your own. `moveItem(itemId, to, reason)` moves an item without a drag and obeys the constraints of the lists. `pickUp`, `drop` and `cancel` control a keyboard drag. `announce(message)` says a message in the polite live region.

```svelte
<Sortable.Root bind:context onMove={(move) => (board = applySortableMove(board, move))}>
	<!-- lists -->
</Sortable.Root>
```
