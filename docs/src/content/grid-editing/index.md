---
title: Grid editing
description: Cell edits with validation, undo and async save, your own editors, cell ranges with copy, paste and fill, formulas and row dragging in the Svelte Grid.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Edit from './demos/edit.svelte';
	import editSource from './demos/edit.svelte?highlight';
	import api from './api.json';
</script>

# Grid editing

A [DataGrid](/docs/datagrid) is read-only at first. Give it `editing`, give `edit` to each column that the user can change, and save the changes in `onEdit`. The grid never changes `items`.

This demo has checks on the price and the stock, and cell ranges. The status and the rating have their own editors. The supplier has a list with search. The **Server fails** switch makes the next save fail, and the old value comes back.

<Demo source={editSource}><Edit /></Demo>

## Edits

```svelte
<script lang="ts">
	import { Grid } from '@human-kit/ui/grid';
	import { applyEdits, editing } from '@human-kit/ui/grid/edit';

	let orders = $state.raw(first);
</script>

<Grid
	items={orders}
	aria-label="Orders"
	{editing}
	onEdit={async (edits) => {
		await save(edits.map(({ key, changes }) => ({ key, changes })));
		orders = applyEdits(orders, edits);
	}}
	columns={[
		{ accessorKey: 'customer', edit: { required: true } },
		{ accessorKey: 'amount', edit: { min: 0 } },
		{ accessorKey: 'status', edit: { options: ['open', 'paid'] } }
	]}
/>
```

- `onEdit` gets `{ row, key, changes }[]`: for one cell, a row, a batch, a paste, undo and redo.
- With a promise, the new values show with `aria-busy` until the answer. A rejection takes them back and shows the error.
- The last save of a cell wins. An old answer does not replace a newer value.
- The type of each editor comes from the values of the column: text, number, date, checkbox or select.
- `validate` takes a function or a Standard Schema. A text is the error message.
- `when(row)` makes the cell of one row read-only.
- `applyEdits(items, edits)` gives a new array with the changes. A row without changes keeps its object.
- `{ options, search: true }` is a list with a field of search. A field with a list of values takes `multiple: true`. The grid loads this editor when it opens.
- With `editMode="row"`, the changes of a row go to `onEdit` together. With `"batch"`, they wait for `grid.edit.apply()`.

`grid.edit` has `start`, `commit`, `cancel`, `undo`, `redo`, `canUndo`, `canRedo`, `changes`, `apply` and `discard`.

## Your own editor

The snippet `edit_<id>` is the editor of the column `<id>`. It gets `{ value, set, commit, cancel, error, row }`, with the type of the field. Use the components of the library in it, such as [Select](/docs/select), [ComboBox](/docs/combobox) or [Rating](/docs/rating).

```svelte
<Grid
	{editing}
	items={products}
	aria-label="Products"
	columns={[{ accessorKey: 'rating', edit: true }]}
>
	{#snippet edit_rating({ value, set })}
		<Rating.Root {value} onChange={(next) => set(next)} aria-label="Rating">…</Rating.Root>
	{/snippet}
</Grid>
```

A popup of your editor must have `aria-controls` on its trigger, such as the triggers of the library. Then the focus can go into the popup, and the editor stays open.

## Keys of the editors

| Key                            | Result                                            |
| ------------------------------ | ------------------------------------------------- |
| `Enter`, `F2`, double click    | Opens the editor. On touch, a double tap.         |
| A character                    | Opens the editor with this character.             |
| `Enter` in the editor          | Saves and goes down. With `Shift`, up.            |
| `Tab` in the editor            | Saves and goes right. With `Shift`, left.         |
| `Escape`                       | Cancels the edit.                                 |
| `Ctrl+Z`, `Ctrl+Y`             | Undo and redo.                                    |
| `Space`, `Enter` on a checkbox | Changes a boolean. `Shift+Space` selects the row. |

A value that is not valid keeps the editor open, with its message. A scroll keeps the editor and its draft. After the edit, the focus goes back to the cell.

## Cell ranges

Give `ranges`. The user can then select rectangles of cells with a drag, with `Shift` and the arrows, or with a tap on touch. `Ctrl+C` copies them as text with tabs, which a spreadsheet reads. With `editing` too, the user can paste, cut and empty them. A drag of the square handle fills cells.

```svelte
<Grid {items} {columns} {editing} {ranges} aria-label="Orders" onEdit={save}>
	{#snippet rangeStatus({ count, sum, avg })}
		<p>{count} cells. Sum: {sum}.</p>
	{/snippet}
</Grid>
```

A paste, a cut or a fill is one call of `onEdit` and one step of undo. The grid checks each cell, and changes only the cells that the user can edit.

## Formulas

`createFormulas` from `@human-kit/ui/grid/formula` gives formulas to the cells, such as `=[price]*[qty]`. A user writes a formula in a cell that has `edit`. `FormulaBar` shows the formula of the focused cell.

```svelte
<script lang="ts">
	import { createFormulas, FormulaBar } from '@human-kit/ui/grid/formula';

	const formulas = createFormulas(items, { formulas: { total: '[price]*[qty]' } });
	const grid = gridFor(() => items, { formulas, editing });
</script>

<FormulaBar {grid} />
<Grid {grid} {columns} onEdit={apply} aria-label="Order" />
```

## Row dragging

`rowDragging` moves rows with the mouse, touch or keys. Add the column of handles with `rowDragHandle()`.

```svelte
<script lang="ts">
	import { rowDragging, rowDragHandle } from '@human-kit/ui/grid/row-drag';

	let tasks = $state.raw(first);
</script>

<Grid
	bind:items={tasks}
	{rowDragging}
	columns={[rowDragHandle(), { accessorKey: 'name' }]}
	aria-label="Tasks"
/>
```

`Enter` or `Space` on a handle picks the row up, the arrows select the place, and `Enter` drops it. With `onRowMove`, the grid changes nothing and gives you the move. A sorted grid does not move rows.

## Agents

To let an agent change cells, give `edit` to the tools of the grid. It follows the `edit` option of each column, and your `confirm` function must accept each call.

```svelte
<Grid {grid} agent={{ name: 'orders', edit: { description: 'Change orders.', confirm: ask } }} />
```

## API reference

<ApiReference api={api} />
