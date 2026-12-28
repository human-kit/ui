---
title: DataGrid
description: A headless data grid for large collections, with virtualized rows, resizable columns, keyboard cell navigation, row selection, and a composable part-based API.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import api from './api.json';
</script>

# DataGrid

This is a headless data grid that the user can operate. It is made for large collections. It makes only the rows that the user sees, the user can resize the columns, and the keyboard moves from cell to cell.

<Demo source={heroSource}><Hero /></Demo>

## DataGrid or Table

Both components have the same parts and almost the same props. They differ in the markup that they make and in the work that they do for each cell.

- Use `Table` for a small, static table. It makes native `table` elements, thus the browser gives you the table semantics and the table layout.
- Use `DataGrid` for a large table. It makes `div` elements with ARIA grid roles. It supports virtualized rows, resizable columns, pinned columns, and keyboard navigation from cell to cell.

For many columns, cell edits, groups, pivot or export, use [Grid](/docs/grid): one component with `items` and `columns`. To try each function of it, open the [Grid playground](/grid-playground).

## Anatomy

`DataGrid.Root` makes an interactive `grid` out of `div` elements. Put each header cell in a `DataGrid.Column`. That part has no DOM of its own. It only registers the column.

```svelte
<script>
	import { DataGrid } from '@human-kit/ui';
</script>

<DataGrid.Root aria-label="Users grid">
	<DataGrid.Header>
		<DataGrid.Row>
			<DataGrid.Column id="email" rowHeader>
				<DataGrid.ColumnHeaderCell>Email</DataGrid.ColumnHeaderCell>
			</DataGrid.Column>
			<DataGrid.Column id="group">
				<DataGrid.ColumnHeaderCell>Group</DataGrid.ColumnHeaderCell>
			</DataGrid.Column>
		</DataGrid.Row>
	</DataGrid.Header>

	<DataGrid.Body>
		<DataGrid.Row id="danilo">
			<DataGrid.Cell>danilo@example.com</DataGrid.Cell>
			<DataGrid.Cell>Developer</DataGrid.Cell>
		</DataGrid.Row>
		<DataGrid.EmptyState>No users found.</DataGrid.EmptyState>
	</DataGrid.Body>
</DataGrid.Root>
```

## Performance design

The grid keeps the cost of each cell low, because a large grid has thousands of them.

- A cell is a light element. The grid listens once for the events of all of its cells.
- The grid writes one CSS width rule for each column, through the CSSOM. A resize changes one rule, not every cell.
- With `virtualizer`, each row has an absolute position. The grid makes only the rows in view.
- A cell registers with fewer effects. The `span` filler cell fills the space at the end of a row.
- The resize handle sets `touch-action` only on coarse pointers, thus a touch screen can still scroll.

## Keyboard navigation

The `keyboardNavigation` prop sets how far the roving tab stop goes into the body.

- `"grid"` — the arrow keys move from cell to cell. This is the default. The row is also a stop at the edge of its cells. `ArrowLeft` on the first cell and `ArrowRight` on the last cell move the focus to the row. `ArrowRight` on the row moves it back to the first cell.
- `"row"` — the arrow keys move from row to row. There is one focus target for each row, which is cheaper for a large grid.
- `"none"` — the keyboard does not go into the body. Use this mode only when nothing in the body does an action.

## Usage guidelines

- Give `DataGrid.Root` an `aria-label` or an `aria-labelledby` attribute.
- Give each body row an `id` when you use selection.
- Use `columnWidths` and `onColumnWidthsChange` when your own code controls the widths. Put a `DataGrid.ColumnResizer` in a `DataGrid.ColumnHeaderCell` to make that column resizable.
- Give a utility column, for example a column of checkboxes, an explicit `width`, `minWidth`, and `maxWidth`.
- For a server render, give each column a px width or an `fr` width. The server writes the px widths, and CSS gives an `fr` column the remaining space. Thus the first paint has the final widths.
- `defaultColumnWidths` and `columnWidths` also go into the server render. Use them to keep the widths that a user set with a resize.
- On the server, a `%` column has its `minWidth`. Its width can change at hydration.
- Set `ssrMinDataGridWidth` to the sum of the column widths when the grid can be wider than its box. This keeps the layout from moving at hydration.
- The grid does not do the pagination. Cut the data before you make the grid, and put a [Pagination](/docs/pagination) under it.

## Accessibility

- `DataGrid.Root` makes an interactive `grid`. The keyboard operation uses a roving `tabindex` across the header cells and the body cells.
- A column resize handle is a keyboard-accessible separator. Push `Enter` to start the resize mode. Use the horizontal arrow keys to change the width. Push `Enter` again to leave the resize mode.
- `DataGrid.SortTrigger` makes the trigger button. The component writes each sort change into a polite live region for a screen reader.

## API reference

<ApiReference api={api} />
