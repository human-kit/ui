# Sortable

## Description

`Sortable` is drag and drop for lists. The user moves an item to a new position in its list, or to a different list. A mouse, a pen, a finger and the keyboard can do each move. The data is yours: the component reports each move, and it writes the move into bound arrays.

## Anatomy

- `Sortable.Root`
- `Sortable.List`
- `Sortable.Item`
- `Sortable.Handle`
- `Sortable.DropIndicator`
- `Sortable.Overlay`
- `Sortable.MoveTargets`

```svelte
<Sortable.Root>
	<Sortable.List id="tasks" label="Tasks" bind:items={tasks} class="relative">
		{#each tasks as task (task.id)}
			<Sortable.Item id={task.id}>{task.title}</Sortable.Item>
		{/each}
		<Sortable.DropIndicator class="h-0.5 bg-blue-500" />
	</Sortable.List>
</Sortable.Root>
```

## Usage guidelines

- Give each list an `id` and a `label`. A move reports the `id` values, and the announcements say the `label`.
- Give one `Sortable.Item` for each entry of the list, in the order of your data. The `id` of the item is the key of the entry.
- Bind `items` on each list for a list that the component updates. Use `onMove` on the root with `controlledItems` to update your data yourself. `applySortableMove` applies a move to a record of arrays.
- Move the items by `--sortable-shift` with `translate`: they make room for the item during a drag. Or put one `Sortable.DropIndicator` in each list, and give the list `position: relative`. The indicator is a line where the item lands.
- Add a `Sortable.Handle` when the item has its own clicks, for example a card with buttons. Only the handle starts a drag then.
- Add a `Sortable.Overlay` for a copy of the item that follows the pointer. Without `children`, it copies the item, and `data-sortable-copy` styles the copy. Without an overlay, use `--sortable-drag-x` and `--sortable-drag-y` on the item.
- Use `accepts`, `maxItems` and `disabled` on a list to refuse items. Use `type` and `disabled` on an item.
- With more than one list, add `--sortable-list-shift` to the padding of each list. It is the room for an item at the end of a list.
- Use `orientation="horizontal"` for a row. A board is a row of vertical lists. `Kanban` composes a board with columns that move.
- A row can wrap (`flex-wrap: wrap`, or a grid with cells of one size). Move its items with `--sortable-shift-x` and `--sortable-shift-y`. Add `--sortable-list-shift-y` to the padding under the items. Use `gap`, not margins, between the items.
- Put a list in an item of a different list for nested lists, with `accepts` and `type` that keep the two kinds apart.
- Add `Sortable.MoveTargets` in each item for a second way to move it, with a menu or with buttons. Some users cannot drag.

## Behavior

- The component moves nothing during a drag. Each other item gets the distance to its place with the target in `--sortable-shift`, and the drop calls `onMove` one time. The component finds the target in the measures of the pick-up, thus an item that moves does not change the target. A list that moves during the drag, for example a centered list that gets longer, takes its items with it, and the target follows it. A measure is the place of the item in the layout. The `transform` of the item itself does not count, also during an animation of your own.
- Each item also gets its exact move on the two axes, in `--sortable-shift-x` and `--sortable-shift-y`. In a row with one line, `-x` is the same as `--sortable-shift`. In a row that wraps, only `-x` and `-y` show a change of line. A list gets the height that the target adds to it in `--sortable-list-shift-y`.
- In a row with more than one line, the center of the item gives the line, and then its place in the line. The free space after a line is the end of that line. The space under the last line is the end of the list. The target comes from the lines of the pick-up, thus it does not flicker.
- In a keyboard drag, `--sortable-drag-x` and `--sortable-drag-y` on the item give the distance to its target.
- A mouse or a pen must move 5 pixels before a drag starts (`dragThreshold`). A shorter press is a click.
- A finger must stay on an item for 250 ms before a drag starts (`touchDelay`). A swipe before that time scrolls the page. A handle has `touch-action: none`, thus a drag from it starts at once. A handle with `delayTouch` waits as an item does.
- A finger can tap a button or a link in an item, also with a slow tap. The drag starts from it only when the finger moves after `touchDelay`. After a long press, about 500 ms, the browser sends no click.
- A finger that lifts an item and releases it without a move does not click the item.
- In nested lists, a press on an inner item starts the drag of that item, not of the item around it. A list that refuses the item gives the item to the list around it that takes it.
- During a press the component stops the text selection, the menu of a long press and the native drag of links and images. A press in a text field of the item does not start a drag.
- The item aims, not the pointer. The target list is the list that the item covers most, and the center of the item gives the position. The target stays in its list until a different list covers clearly more of the item.
- The pointer also puts the item at the end of a list. It must be past the middle of the last item, and the center of the dragged item must be on that item.
- In a list of lists, a list takes the whole of its column, from one side of the outer list to the other. A list also takes the room that it opens for the item.
- An item over no list, for example in the gap between two lists, aims at the nearest list. This occurs only while the item or the pointer is inside the area of the lists.
- Near an edge, the nearest container under the center of the item scrolls, and then the window (`autoScroll`). Only containers around the lists or the item scroll.
- `Escape` cancels a pointer drag. The item stays at its first position. The release that follows clicks nothing.
- A release with the item outside the area of the lists, or over a list that refuses the item, cancels the drag. The item takes the focus back.
- At the place of the item, a drop moves nothing. The indicator does not show, and no item has a shift.
- `haptics` gives a short vibration at a touch pick-up. It is off by default.
- The component sets no motion. `onDragEnd` and `onMove` come before the page changes, thus you can measure the items for an animation of your own. `onDragEnd` gives `dropRect`: the last rect of the overlay, or of the item, on the screen. It is null for a move without a drag.
- After a move the item has the focus. A move to a different list makes the item again in that list, and the focus goes to it.
- A choice in `Sortable.MoveTargets` moves the item as a drop does, with the reason `menu`. A call of `moveItem` on the context is a drop too: `onMove` and then `onDragEnd`.

## Accessibility

- Each list is a `role="list"` with a name. Each item is a `role="listitem"`. A list keeps the content of a card readable, and a card can hold buttons and links.
- Without a handle, the item is the tab stop of its list. It has `aria-roledescription="sortable item"` and `aria-describedby` with the keyboard instructions.
- With a handle, the handle is a `role="button"` with the name "Move" and the label of the item. It has the instructions too.
- Each list is one tab stop. The arrows move the focus between its items, and `Tab` goes to the next list.
- `Space` or `Enter` picks up an item. The arrows move its target, `Home` and `End` go to the ends, and the arrows across the list go to the next list. `Space` or `Enter` drops it, and `Escape` cancels.
- A polite live region says the pick-up, each new position, the drop and the cancel. `getAnnouncement` replaces the text.
- The texts come from `LocaleProvider`.

## API reference

- `Sortable.Root`
  - `onMove?: (details) => void`, `onDragStart?: (details) => void`, `onDragEnd?: (details) => void`
  - `onDragEnd` gives `dropRect: DOMRect | null`: the last rect of the overlay, or of the item, on the screen
  - `controlledItems?: boolean`, `disabled?: boolean`
  - `dragThreshold?: number`, `touchDelay?: number`, `autoScroll?: boolean`, `haptics?: boolean`
  - `instructions?: string`, `getAnnouncement?: (details) => string | null | undefined`
- `Sortable.List`
  - `id: SortableKey`, `items?: T[]`, `getItemKey?: (item) => SortableKey`
  - `orientation?: 'vertical' | 'horizontal'`
  - `accepts?: string[] | (item) => boolean`, `maxItems?: number`, `disabled?: boolean`
  - `label?: string`
- `Sortable.Item`
  - `id: SortableKey`, `type?: string`, `disabled?: boolean`, `label?: string`
- `Sortable.MoveTargets`
  - `itemId?: SortableKey`, `listPosition?: 'start' | 'end'`
  - `children: Snippet<[{ targets, itemLabel, triggerLabel }]>`
