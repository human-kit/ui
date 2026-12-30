---
title: Sortable
description: Accessible drag and drop for Svelte lists. Reorder items and move them between lists with a mouse, a finger or the keyboard, with announcements, constraints and autoscroll.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Connected from './demos/connected.svelte';
	import connectedSource from './demos/connected.svelte?highlight';
	import Horizontal from './demos/horizontal.svelte';
	import horizontalSource from './demos/horizontal.svelte?highlight';
	import Handle from './demos/handle.svelte';
	import handleSource from './demos/handle.svelte?highlight';
	import Wrap from './demos/wrap.svelte';
	import wrapSource from './demos/wrap.svelte?highlight';
	import Constrained from './demos/constrained.svelte';
	import constrainedSource from './demos/constrained.svelte?highlight';
	import MoveTo from './demos/move-to.svelte';
	import moveToSource from './demos/move-to.svelte?highlight';
	import api from './api.json';
</script>

# Sortable

`Sortable` is drag and drop for lists. The user moves an item to a new position in its list, or to a different list. A mouse, a pen, a finger and the keyboard can do each move, and a screen reader hears each step.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

`Sortable.Root` holds the drag. `Sortable.List` is one list, and `Sortable.Item` is one item in it. `Sortable.Handle`, `Sortable.Overlay` and `Sortable.DropIndicator` are optional. The indicator is a line where the item lands. The demos on this page do not use it: their items make room for the item instead (see [Style](#style)).

```svelte
<script>
	import { Sortable } from '@human-kit/ui';

	let tasks = $state([
		{ id: 'a', title: 'Plan' },
		{ id: 'b', title: 'Build' }
	]);
</script>

<Sortable.Root>
	<Sortable.List id="tasks" label="Tasks" bind:items={tasks} class="relative">
		{#each tasks as task (task.id)}
			<Sortable.Item id={task.id}>
				<Sortable.Handle>⠿</Sortable.Handle>
				{task.title}
			</Sortable.Item>
		{/each}
		<Sortable.DropIndicator class="h-0.5 bg-blue-500" />
	</Sortable.List>
	<!-- a copy of the item follows the pointer -->
	<Sortable.Overlay />
</Sortable.Root>
```

## Data

The data is yours. Give each list an `id`, and give each item the `id` of its entry. Put the items in the order of your data: the list reads the order of the items from the document.

Bind `items` on each list, and the component writes each move into the arrays. A move between two lists writes into both arrays. The default key of an entry is its `id` field, or the entry itself for a string or a number. Give `getItemKey` for a different key.

For a state that you hold yourself, give `controlledItems` to the root. The component then writes nothing, and it reports the move in `onMove`:

```svelte
<script>
	import { Sortable, applySortableMove } from '@human-kit/ui';

	let board = $state({ todo: [], done: [] });
</script>

<Sortable.Root controlledItems onMove={(move) => (board = applySortableMove(board, move))}>
	<!-- the lists -->
</Sortable.Root>
```

`onMove` receives the move:

- `itemId` is the id of the item.
- `from` is the list and the index where the item was.
- `to` is the list and the index of the item after the move.
- `reason` is `pointer`, `keyboard` or `menu`. A move from `Sortable.MoveTargets` has the reason `menu`.

`onMove` does not run for a drop at the first position. `onDragStart` runs at the pick-up, and `onDragEnd` runs at the drop or at the cancel.

## Two connected lists

A drag can go from one list to a different list in the same root. The list under the item shows `data-drop-target`. The items of the first list close the place of the item, and the items of the target list open a place for it. The target list grows by `--sortable-list-shift`.

<Demo source={connectedSource}><Connected /></Demo>

## A horizontal list

Give `orientation="horizontal"` for a row. The shift is then on the horizontal axis, the drop line is vertical, and the left and right arrows move the item. The arrows follow the text direction. A board is a row of vertical lists, and each list can have a different orientation.

<Demo source={horizontalSource}><Horizontal /></Demo>

## A list that wraps

A horizontal list can have more than one line, for example a row of chips with `flex-wrap: wrap`. An item can then change its line, thus move each item on both axes, with `--sortable-shift-x` and `--sortable-shift-y`. A new line makes the list taller. Add `--sortable-list-shift-y` to the padding under the items. `--sortable-list-shift` is `0px` in such a list, as room along the lines would change them.

```svelte
<Sortable.List
	id="columns"
	label="Columns"
	orientation="horizontal"
	class="flex flex-wrap gap-2 pb-[max(0px,var(--sortable-list-shift-y,0px))]"
>
	<Sortable.Item
		id="doctor"
		class="translate-x-(--sortable-shift-x) translate-y-(--sortable-shift-y)"
	>
		Doctor
	</Sortable.Item>
</Sortable.List>
```

The center of the item gives the line, and then its place in the line. The free space after the last item of a line is the end of that line. The space under the last line is the end of the list. The component finds the target in the lines of the pick-up, thus the target does not flicker. A list that gets taller can move, for example in a centered box. The target goes with it, and it cannot go back and forth with a pointer that does not move.

Use `gap` for the space between items, not margins. `justify-content` and `align-items` can be at the start, the center or the end. A grid works when all its cells have one size.

<Demo source={wrapSource}><Wrap /></Demo>

## A handle

Without a handle, the whole item starts a drag. Add a `Sortable.Handle` when the item has its own controls, for example a checkbox or a link. Only the handle starts a drag then, and the handle takes the focus.

<Demo source={handleSource}><Handle /></Demo>

## Constraints

A list can refuse an item:

- `accepts` is an array of item types, or a function that receives the item and its list. An array refuses an item without a `type`.
- `maxItems` is the most items that the list holds. A full list refuses a new item, and it shows `data-full`.
- `disabled` on a list stops the drag of its items, and the list takes no item.

A list always takes its own items back. A list under the item that refuses it shows `data-over` without `data-drop-target`. A `disabled` item stays in the tab order, but it does not move.

<Demo source={constrainedSource}><Constrained /></Demo>

## Move without a drag

Some users cannot drag: a drag needs a press, a hold and a move at the same time. Give these users a second way to move an item. `Sortable.MoveTargets` gives the places that an item can move to, and you show them in a `Menu`, with buttons or in a select:

- Move up and Move down: one step in the list.
- Move to top and Move to bottom: the two ends of the list.
- Move to a different list, for each list that takes the item. The item goes to the end of that list. Give `listPosition="start"` for the start.

In a horizontal list, the labels say left, right, start and end. Left and right follow the text direction.

A choice moves the item as a drop does. `onMove` and `onDragEnd` receive the reason `menu`, the live region says the move, and the item takes the focus after the move. A moved item takes the focus also in a different list.

<Demo source={moveToSource}><MoveTo /></Demo>

The part makes no element. Put it in a `Sortable.Item`, and make one menu item for each target:

```svelte
<Sortable.Item id={task.id} label={task.title}>
	{task.title}
	<Sortable.MoveTargets>
		{#snippet children({ targets, triggerLabel })}
			<Menu.Root>
				<Menu.Trigger aria-label={triggerLabel}>…</Menu.Trigger>
				<Menu.Content>
					{#each targets as target (target.key)}
						<Menu.Item disabled={target.disabled} onAction={target.move}>
							{target.label}
						</Menu.Item>
					{/each}
				</Menu.Content>
			</Menu.Root>
		{/snippet}
	</Sortable.MoveTargets>
</Sortable.Item>
```

Each target has these fields:

- `key` is a stable key for an `{#each}` block.
- `kind` is `previous`, `next`, `first`, `last` or `list`.
- `label` is the text in the locale, for example "Move to Done".
- `to` is the list and the index after the move.
- `disabled` is true when the move cannot occur now. The item is at that place already, the list is full, the item or its list is disabled, or a drag is open.
- `move()` moves the item, and it returns whether the item moved.

A list that is disabled, or whose `accepts` refuses the item, is not in the targets. A full list is in the targets, with `disabled`.

`triggerLabel` is a name in the locale for the button that opens the targets, for example "Move options for Apple". Give the item a `label`: the name and the announcements use it.

Outside an item, give `itemId`, for example for a toolbar that moves the selected item. The function `getSortableMoveTargets(context, itemId, options)` gives the same targets, for a composition of your own.

The part is a separate import. A page that does not use it does not load its code, and `Sortable` does not load `Menu`.

## Nested lists

A list can be in an item of a different list, for example the cards of a column in a board of columns. Keep the two kinds apart with `type` and `accepts`. The outer list takes only the outer items, and each inner list takes only the inner items.

- A press on an inner item starts the drag of that item, not of the outer item around it.
- A list under the item that refuses it gives the item to the list around it that takes it. Thus a column that moves over the cards of a different column still finds its place on the board.
- An inner list under the item wins over the list around it.

[Kanban](/docs/kanban) is a board with this composition.

## Pointer and touch

The component uses pointer events. It does not use the native drag of the browser. The native drag does not work with a finger on many phones, and it has no keyboard path.

- A mouse or a pen must move 5 pixels before a drag starts. A shorter press is a click. Change the distance with `dragThreshold`.
- A finger must stay on an item for 250 ms before a drag starts. A swipe before that time scrolls the page. Change the time with `touchDelay`.
- A handle has `touch-action: none`, thus a drag from it starts at once. Give `delayTouch` to a large handle, for example the header of a column. A finger then waits for the touch delay on it, and a swipe on it scrolls the page.
- During a press the component stops the text selection, the menu of a long press and the native drag of links and images.
- A press in a text field of the item does not start a drag. A press on a button or a link starts a drag only after a move, and a click without a move goes to the button.
- The item aims, not the pointer. The target list is the list that the item covers most. The center of the item gives the position in that list. Thus a card that you hold at its edge goes to the column that holds most of it.
- The pointer also puts the item at the end of a list. It must be past the middle of the last item, and the center of the dragged item must be on that item.
- In a list of lists, such as a board, a list takes its whole column, from one side of the board to the other. An item under a short column, or over its header, is in that column. A list also takes the room that it opens for the item.
- The target stays in its list until a different list covers clearly more of the item. Thus the target does not jump between two lists that cover the item equally.
- An item over no list, for example in the gap between two columns, aims at the nearest list. This occurs only while the item or the pointer is inside the area of the lists.
- Near an edge, the nearest container under the center of the item scrolls. When that container is at its end, the window scrolls. Only a container around the lists or around the item of the drag scrolls. A scrollable area without a list stays still: its scroll cannot show a place for the item. The scroll stops where the item would leave the lists. The room that a list adds to take the item is no room to scroll to. A list that loads more items gives more room. Set `autoScroll` to `false` to stop it.
- `Escape` cancels a pointer drag, and the item stays at its first position. The release that follows clicks nothing.
- A release with the item outside the area of the lists, or over a list that refuses the item, also cancels the drag. The item stays at its place and takes the focus back, and `onDragEnd` gives `outcome: 'cancel'`.
- Set `haptics` for a short vibration when a finger picks up an item. It is off by default. A browser without the Vibration API ignores it, and some browsers vibrate only after a first tap on the page.

## Style

The component moves nothing in the document during a drag. It measures the items one time at the pick-up, and it finds the target in those measures. A measure is the place of an item in the layout. The `transform` of the item itself does not count, also while an animation of your own still moves the item. The `translate` property and a transform on an element around the item still count. It gives each item the distance to its place with the target, and you move the items with CSS. An item that moves thus does not change the target, and a drop never lands on an item that moved away. Use the data attributes and the CSS variables to show the drag:

- The root shows `data-dragging` during a drag.
- A list shows `data-dragging`, `data-over`, `data-drop-target`, `data-empty`, `data-full` and `data-orientation`.
- The item of the drag shows `data-dragging`. With an overlay, it also shows `data-placeholder`.
- The item next to the line shows `data-drop-position`, with the value `before` or `after`.
- At the place of the item, a drop moves nothing. The line and `data-drop-position` do not show there, and the item of the drag shows the place. The slots just before and just after the item are that place too.
- During a drag, each other item carries `--sortable-shift`: the distance in pixels to move it along its list, with `translate`. It also carries `--sortable-shift-x` and `--sortable-shift-y`, the exact move on the two axes. A [list that wraps](#a-list-that-wraps) needs both. The items after the item of the drag close its place, and the items from the target on open a place. The value is negative for a move up, or to the left. An item with a shift shows `data-shifted`. At the place of the item, and without a target, there is no shift. Then the value is `0px`, thus a Sortable inside the item does not get its shift.
- The step of a shift is the size of the item of the drag along the list, and the `gap` of the list. A margin on the items is not in the step: use `gap` for the space between items.
- During a pointer drag, the item carries `--sortable-drag-x` and `--sortable-drag-y`, the distance of the pointer from the press. Use them with `translate` for an item that follows the pointer without an overlay.
- During a keyboard drag, the item carries the same two variables, with the distance to its target. With `translate`, the item goes to the place that the other items open for it.
- A list carries `--sortable-list-shift-y`, the height that the target adds to it. A horizontal list with one line has `0px` there.
- A list that takes an item from a different list carries `--sortable-list-shift`, one step. The list that gives the item carries the negative step. Add it to the padding of the list to make room for the item. Without this, a list shows no room at its end. The other lists carry `0px`.
- The overlay carries `--sortable-overlay-x` and `--sortable-overlay-y`.

The overlay has `position: fixed` and the `z-index` of a popover, thus it shows over the page and no scroller cuts it. Set the `z-index` in its `style` to change it. An ancestor with a `transform`, a `filter` or `contain` moves a fixed element, and the overlay is then not under the pointer. In that case, put the overlay in a `Portal` inside the root. The portal moves it to the end of `body`, and the overlay still gets the context of the root:

```svelte
<script lang="ts">
	import { Portal, Sortable } from '@human-kit/ui';
</script>

<Sortable.Root>
	<!-- the lists -->
	<Portal>
		<Sortable.Overlay class="rounded shadow-lg">
			{#snippet children({ itemId })}
				{itemId}
			{/snippet}
		</Sortable.Overlay>
	</Portal>
</Sortable.Root>
```

Give `target` to the portal for a different container. Without a transformed ancestor, an overlay needs no portal.

Without `children`, the overlay holds a copy of the element of the item: the same markup and classes, thus the same size and content. The copy has `data-sortable-copy`: style the lifted item with it, for example `data-sortable-copy:shadow-lg`. A style that needs a selector from outside the item does not reach the copy. Give `children` for a different view, at the size of the overlay.

## Motion

The component sets no motion. Your transitions on the data attributes and on the variables work as usual, and you can stop them with `prefers-reduced-motion`.

To slide the items while they make room, move them by the shift, with a transition only during a drag:

```svelte
<Sortable.Item
	id={task.id}
	class="translate-y-(--sortable-shift) in-data-[dragging=true]:transition-[translate] motion-reduce:transition-none"
>
	{task.title}
</Sortable.Item>
```

At the drop the order changes, and the shifts stop in the same frame. A shifted item is then already at its new place, thus it does not jump. The transition must stop with the drag: else an item slides from its shift to its new place, and that is the wrong way.

To slide the items to their new place after a drop, a cancel or a move from a menu, give `dropAnimation` to the root. The default is off.

```svelte
<Sortable.Root dropAnimation>...</Sortable.Root>
<Sortable.Root dropAnimation={{ duration: 300, easing: 'ease-out' }}>...</Sortable.Root>
```

The root reads where each item shows before the change, and after the change it slides the item with `element.animate()` and `transform`. A rect includes the shift, thus the slide starts where the user sees the item. The item of the drag slides from the place where the drag ended: the overlay, or the item itself. This is also true after a cancel.

- The default is 200 ms with `cubic-bezier(0.23, 1, 0.32, 1)`. Change them in the object.
- Only the items on the screen slide, at most 100. A list that is off the screen costs one read.
- The item of the move gets `z-index: 1` during its slide, thus it slides over the other items. A parent that makes a layer with `translate` or `transform` keeps its items under the next parent: see the style of Kanban.
- A new drag stops the slide at once. A move in the middle of a slide goes on from where the item shows.
- It does nothing when `prefers-reduced-motion: reduce` matches. Give your transitions `motion-reduce:transition-none` too.
- It uses `transform`. If your items use `transform` for their own motion, animate them yourself: `onDragEnd` gives `dropRect`, the last rect of the overlay or of the item on the screen, before the page changes. It is null for a move without a drag.

All the demos on this page use `dropAnimation`. Open their code for an example.

## Keyboard

Each list is one tab stop. Without a handle the item takes the focus, and with a handle the handle takes it.

| Key                    | Action                                                                     |
| ---------------------- | -------------------------------------------------------------------------- |
| `Tab`                  | Moves the focus to the next list.                                          |
| `↓` `↑` (vertical)     | Moves the focus to the next or the previous item.                          |
| `→` `←` (horizontal)   | Moves the focus to the next or the previous item, in the text direction.   |
| `Home` `End`           | Moves the focus to the first or the last item.                             |
| `Space` `Enter`        | Picks up the item with the focus.                                          |
| Arrows along the list  | With an item picked up: moves the target one position.                     |
| Arrows across the list | With an item picked up: moves the target to the next or the previous list. |
| `Home` `End`           | With an item picked up: moves the target to the start or the end.          |
| `Space` `Enter`        | With an item picked up: drops it at the target.                            |
| `Escape`               | Cancels the drag. The item and the focus stay at their place.              |

The arrows across the list skip a list that refuses the item. The index stays the same in the next list, or it goes to the end of a shorter list. During a keyboard drag the focus stays on the item, and `Tab` does nothing. A loss of the focus cancels the drag. After the drop the item keeps the focus, also in a different list.

## Accessibility

- Each list has `role="list"`, with the name from `label` or `aria-labelledby`. Each item has `role="listitem"`. A list item can hold buttons and links, which a card of a board often has.
- The element that starts a drag has `aria-describedby` with the keyboard instructions. Without a handle, the item also has `aria-roledescription="sortable item"`. A handle has `role="button"` and the name "Move" with the label of the item.
- A polite live region says the pick-up, each new position, the drop and the cancel. For example: "Apple picked up. Position 1 of 4 in Fruits."
- Give `getAnnouncement` for your own texts. Return a string, `null` for no text, or `undefined` for the default text.
- Give `label` to an item when its text is long. The announcements and the name of the handle use it.
- The texts come from `LocaleProvider`. `instructions` replaces the instructions.
- A screen reader in browse mode can keep the arrow keys for itself. `Sortable.MoveTargets` gives a second way to move an item, with a menu or with buttons (see [Move without a drag](#move-without-a-drag)).

## API reference

<ApiReference api={api} />
