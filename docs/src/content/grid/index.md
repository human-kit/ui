---
title: Grid
description: A Svelte 5 data grid for large data — virtualized rows and columns, types inferred from your items, keyboard and screen reader support, and optional modules for edits, filters, groups, pivot, charts and export.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Large from './demos/large.svelte';
	import largeSource from './demos/large.svelte?highlight';
	import api from './api.json';
</script>

# Grid

`Grid` is a data grid for a large number of rows and columns. You configure it with one `columns` array, and it makes only the cells that the user sees. Each feature that you do not use stays out of your bundle.

<Demo source={heroSource}><Hero /></Demo>

To try each function, open the [Grid playground](/grid-playground). It has a list of 141 checks: what to do, and what must happen.

This page tells you about the basics. Three other pages tell you about the modules:

- [Grid editing](/docs/grid-editing): edits, cell ranges, formulas and row dragging.
- [Grid data](/docs/grid-data): filters, sort, menus, server rows, export, import, trees and details.
- [Grid analysis](/docs/grid-analysis): row groups, totals, pivot, charts, the side bar and the status bar.

## Grid, DataGrid or Table

The library has three tables. All of them have keyboard navigation from cell to cell, row selection and a sort.

| Component                  | You write                     | Use it for                                                          |
| -------------------------- | ----------------------------- | ------------------------------------------------------------------- |
| [Table](/docs/table)       | Parts, with your own cells    | A short table with native `table` elements.                         |
| [DataGrid](/docs/datagrid) | Parts, with your own cells    | A long list where you compose each row from parts.                  |
| `Grid`                     | `items` and a `columns` array | Long, wide or live data, and tools such as edits, filters or pivot. |

- Use `Table` when the browser can have all the rows in the DOM.
- Use `DataGrid` when you must control the markup of each cell, and the rows are many.
- Use `Grid` when the data is long, wide, or changes frequently. It also has the modules of a data tool.

## Anatomy

`Grid` is one component. It has no parts. A column names a field of your items, and a snippet with the name `cell_<id>` is the content of its cells.

```svelte
<script lang="ts">
	import { Grid } from '@human-kit/ui/grid';
	import { orders } from './orders.js';
</script>

<Grid
	items={orders}
	aria-label="Orders"
	selectionMode="multiple"
	style="height: 480px"
	columns={[
		{ id: 'select', kind: 'selection', width: 44, pin: 'left' },
		{ accessorKey: 'customer', header: 'Customer', rowHeader: true, sortable: true },
		{ accessorKey: 'status', header: 'Status' },
		{ accessorKey: 'amount', header: 'Amount', format: (amount) => amount.toFixed(2) }
	]}
>
	{#snippet cell_status({ value })}<strong>{value}</strong>{/snippet}
</Grid>
```

Each row needs an `id` field. For a different key, give `getKey`.

## The handle

Your code can read and change a grid from outside, for example with a button. For that, make a handle with `gridFor(items, modules)` and give it to `<Grid {grid}>`. The handle exists from the start. Thus it is a `const`, with no `$state` and no `bind:`.

```svelte
<script lang="ts">
	import { Button } from '@human-kit/ui/button';
	import { Grid, gridFor } from '@human-kit/ui/grid';
	import { exporting } from '@human-kit/ui/grid/export';
	import { orders } from './orders.js';

	const grid = gridFor(orders, { exporting });
</script>

<Button.Root onclick={() => grid.exports.xlsx()}>Excel</Button.Root>
<p>{grid.selectedRows.length} selected</p>

<Grid {grid} aria-label="Orders" selectionMode="multiple" />
```

- The items are an array or a source. When they come from state or from a prop, give a function, such as `() => orders`.
- With calculated columns, give the columns to the handle: `gridFor(items, modules, columns)`, or `gridFor(items, columns)` without modules. Then give `<Grid {grid}>` no `columns`.
- The modules have the names of the props of `<Grid>`. The handle has the members of its modules and no other.
- The state is reactive: `selectedRows`, `selection`, `sort`, `count`, `hiddenColumns` and the state of each module.
- Before the mount and on the server, `mounted` is `false` and the values are empty.
- A method that acts needs a mounted grid. Before the mount, it throws an error.
- One handle is for one `<Grid>`.

A grid that nothing reads from outside needs no handle. Give it `items`, `columns` and each module as a prop.

## Columns

A column has one of three forms.

| Form                             | The value of a cell                                                        |
| -------------------------------- | -------------------------------------------------------------------------- |
| `{ accessorKey: 'total' }`       | The field `total`. The id of the column is `total`, or the `id` you give.  |
| `{ id: 'vat', accessor: (row) }` | The result of `accessor`.                                                  |
| `{ id: 'actions' }`              | No value. When the `id` is the name of a field, the cell shows that field. |

Without `columns`, the grid makes one column for each field with a text, a number, a boolean or a date.

The snippets of a column have the id in their names. `cell_<id>` is the content of its body cells, and `header_<id>` is the content of its header. Modules add `edit_<id>`, `filter_<id>` and `aggregate_<id>`.

```svelte
<Grid items={orders} aria-label="Orders" columns={[{ accessorKey: 'status' }, { id: 'actions' }]}>
	{#snippet header_actions()}<span class="sr-only">Actions</span>{/snippet}
	{#snippet cell_actions({ row })}
		<Button.Root onclick={() => open(row)}>Open</Button.Root>
	{/snippet}
</Grid>
```

A column with a control in its cells needs `interactive: true`. Then `Enter` or `F2` goes to the control, and `Escape` goes back to the cell.

### Types

The grid gets all the types from `items` and `columns`. Your code needs no type annotation and no `as`. A wrong field, column id, column property or snippet name does not compile.

A column of a field gives the type of the field to `format` and to its snippets. A column that is directly in the array gives `unknown` to the `value` of its own `format`, when it has an `accessor`. For that column, use `defineColumn`:

```ts
defineColumn(orders, {
	id: 'vat',
	accessor: (order) => order.amount * 0.2,
	format: (vat) => vat.toFixed(2)
});
```

For columns outside the markup, use `defineColumns`. Without it, TypeScript does not know the type of the rows.

```ts
const columns = defineColumns(orders, [
	{ accessorKey: 'amount', format: (amount) => amount.toFixed(2) },
	{ id: 'vat', accessor: (order) => order.amount * 0.2 }
]);
```

Your code can use the id of a computed column in the handle. For that, give the columns to `gridFor`, after the modules if you have them.

### Cells over more than one column

`colSpan` takes a row and gives the number of columns that its cell covers. The keyboard, the ranges, a copy and the exports follow it.

```ts
const columns = defineColumns(orders, [
	{ accessorKey: 'client', colSpan: (order) => (order.cancelled ? 3 : 1) },
	{ accessorKey: 'units' },
	{ accessorKey: 'total' }
]);
```

### Height of the rows

`rowHeight` is a number, `'auto'`, or a function of the row. The function keeps large lists fast, because the grid does not measure the rows.

```svelte
<Grid {grid} rowHeight={(order) => (order.note ? 56 : 36)} aria-label="Orders" />
```

### Section rows

A row that covers all the columns is a section row. Give `isSection` and the snippet `section`. With a type guard in `isSection`, the section rows and the other rows have different types.

```svelte
<Grid
	items={lines}
	aria-label="Order lines"
	isSection={(line) => line.kind === 'group'}
	columns={[{ accessorKey: 'amount' }]}
>
	{#snippet section({ row })}{row.title}{/snippet}
</Grid>
```

A section row stays in view during a scroll to the side. A part with the attribute `data-grid-scroll` moves with the columns, and inside it a part with `data-grid-stay` stays in view. With `grid.columnLayout`, your code can put a total below its column.

```svelte
{#snippet section({ row })}
	{row.title}
	<span data-grid-scroll>
		{#each grid.columnLayout as column (column.id)}
			<span style="position:absolute; left:{column.x}px; width:{column.width}px">
				{row.totals[column.id]}
			</span>
		{/each}
	</span>
{/snippet}
```

## Large data

The grid makes the DOM for the rows and the columns in view, and uses the same nodes again during a scroll. This demo has 100,000 rows and 200 columns of values. The buttons use `grid.focus(rowIndex, columnId)` of the handle.

<Demo source={largeSource}><Large /></Demo>

For more than a few hundred thousand rows, give a `Source` to `items` in place of an array. `columnar` from `@human-kit/ui/grid` keeps the data by column in typed arrays. `serverRows` loads blocks of rows from a server. See [Server rows](/docs/grid-data#server-rows).

## Modules

A module is an import that you give to a prop. A grid without the module does not load its code, and the props of the module do not compile.

| Prop           | Import from `@human-kit/ui/grid/…` | Page                                      |
| -------------- | ---------------------------------- | ----------------------------------------- |
| `editing`      | `edit`                             | [Editing](/docs/grid-editing)             |
| `ranges`       | `range`                            | [Editing](/docs/grid-editing)             |
| `formulas`     | `formula`                          | [Editing](/docs/grid-editing)             |
| `rowDragging`  | `row-drag`                         | [Editing](/docs/grid-editing)             |
| `filtering`    | `filter`                           | [Data](/docs/grid-data)                   |
| `sorting`      | `sort`                             | [Data](/docs/grid-data)                   |
| `menus`        | `menu`                             | [Data](/docs/grid-data)                   |
| `exporting`    | `export`                           | [Data](/docs/grid-data)                   |
| `pagination`   | `pagination`                       | [Data](/docs/grid-data)                   |
| `tree`         | `tree`                             | [Data](/docs/grid-data)                   |
| `detail`       | `detail`                           | [Data](/docs/grid-data)                   |
| `grouping`     | `group`                            | [Analysis](/docs/grid-analysis)           |
| `pivoting`     | `pivot`                            | [Analysis](/docs/grid-analysis)           |
| `charting`     | `chart`                            | [Analysis](/docs/grid-analysis)           |
| `columnMoving` | `column-move`                      | [Data](/docs/grid-data#columns-and-rows)  |
| `headerGroups` | `header-groups`                    | [Data](/docs/grid-data#columns-and-rows)  |
| `rowPinning`   | `pin-rows`                         | [Data](/docs/grid-data#columns-and-rows)  |
| `rowSpanning`  | `row-span`                         | [Data](/docs/grid-data#columns-and-rows)  |
| `tooltips`     | `tooltip`                          | [Data](/docs/grid-data#cells-and-states)  |
| `notes`        | `notes`                            | [Data](/docs/grid-data#cells-and-states)  |
| `overlays`     | `overlays`                         | [Data](/docs/grid-data#cells-and-states)  |
| `cellFlash`    | `flash`                            | [Data](/docs/grid-data#cells-and-states)  |
| `transactions` | `transactions`                     | [Data](/docs/grid-data#cells-and-states)  |
| `aligned`      | `align`                            | [Data](/docs/grid-data#cells-and-states)  |
| `printing`     | `print`                            | [Data](/docs/grid-data#export-and-import) |

The modules that change columns are on [Data](/docs/grid-data#names-copies-and-find): `renaming`, `duplicating` and `finding`. The calculations of the user are on [Analysis](/docs/grid-analysis#calculations-of-the-user): `calculating`, `showingValues` and `groupEditing`.

Two more imports are not props. `rowNumbers()` from `row-numbers` is a column of row numbers. A [Sparkline](/docs/chart-sparkline) can draw in the cells of a column.

## Events

Each part of the grid has its own prop for events: `rowEvents`, `cellEvents`, `headerEvents`, `sectionEvents` and `footerEvents`. The keys are the names of the event attributes. A handler gets your data first and the event last, thus you do not read a DOM node.

```svelte
<Grid
	items={orders}
	aria-label="Orders"
	rowEvents={{ oncontextmenu: (order, event) => openMenu(order, event) }}
	cellEvents={{ ondblclick: ({ row, id }) => edit(row, id) }}
/>
```

For the main action of a row, such as a click or `Enter`, use `onRowAction`.

## Keyboard

| Key                        | Result                                                                        |
| -------------------------- | ----------------------------------------------------------------------------- |
| Arrow keys                 | Moves from cell to cell. `ArrowUp` from the first row goes to the header.     |
| `Home`, `End`              | Goes to the first or last cell of the row.                                    |
| `Ctrl+Home`, `Ctrl+End`    | Goes to the first header, or to the last cell of the grid.                    |
| `PageUp`, `PageDown`       | Moves one page of rows.                                                       |
| `Enter`                    | On a header with a sort, sorts. On a row, calls `onRowAction`.                |
| `Space`                    | Selects or clears the row. On the header of the checkboxes, selects all rows. |
| `Ctrl+A`                   | With `selectionMode="multiple"`, selects all rows.                            |
| `Enter`, `F2`              | On an `interactive` cell, goes to its first control.                          |
| `Escape`, `F2`             | From a control in a cell, goes back to the cell.                              |
| `ArrowRight` in the header | Goes to the resize handle of a resizable column, then to the next header.     |

With the focus on a resize handle, `Enter` starts the resize. The left and right arrows change the width, `Home` gives the minimum and `End` fits the content. `Enter` ends the resize, and `Escape` cancels it. Use `Cmd` for `Ctrl` on macOS. In a right-to-left grid, the left and right arrows change places.

`keyboardNavigation="row"` moves the tab stop from the cells to the rows. `"none"` removes the tab stop from the body.

## Accessibility

- The grid has the role `grid`, or `treegrid` with groups, a tree or details. Give it `aria-label` or `aria-labelledby`.
- The grid is one tab stop. The arrow keys move inside it, and `Tab` leaves it.
- The server sends the first rows with the content of your snippets, so the page is complete before its script loads.
- A row that the grid does not show has no DOM. The grid thus gives `aria-rowcount`, `aria-colcount` and the position of each row and cell.
- The row with the focus stays in the DOM during a scroll. The focus does not go to the page.
- A column with `rowHeader: true` gives its cells the role `rowheader`. A screen reader reads it as the name of the row.
- The grid tells a sort, a selection, a new width and the result of a filter in a polite live region. The texts are in English or Spanish from `locale`, and `messages` changes them.
- With forced colors, a selected row uses the highlight colors of the system.
- The browser search cannot find a row that is not in the DOM. Give a quick filter, or use `grid.find`.

## Performance design

- The grid renders rows and columns in view only. A scroll changes the text of the same nodes, and does not make new ones.
- The grid moves its content only in the frame that paints it. Thus a fast scroll shows no empty area.
- One listener for each event name serves all the cells.
- One style rule for each column holds its width. A resize changes one rule, not every cell.
- A snippet in a cell costs more than a text. For thousands of small charts or other marks, give a column a `cell` renderer, which has no component.
- A sort and a filter of many rows run in slices, so the page stays usable.

## Agents

With the `agent` prop, the grid gives tools to an agent through WebMCP, when the browser has it.

```svelte
<Grid
	{grid}
	aria-label="Orders"
	agent={{ name: 'orders', description: 'The orders of the shop' }}
/>
```

To give the tools to a model yourself, take them from `gridTools` after the grid mounts. Each tool has a `name`, a `description`, an `inputSchema` (JSON Schema) and `execute`.

```ts
import { gridTools } from '@human-kit/ui/grid/agent';

const tools = gridTools(grid, { name: 'orders' });
```

| Tool                           | With                 | It does                                       |
| ------------------------------ | -------------------- | --------------------------------------------- |
| `describe`                     | all grids            | Tells what is on, the columns and the state.  |
| `query`, `aggregate`           | all grids            | Read rows and totals, in pages.               |
| `sort`, `columns`, `reveal`    | all grids            | Sort, show, hide, resize, move and pin.       |
| `select`, `run_action`         | selection, `actions` | Select rows and run the action of a row.      |
| `filter`                       | `filtering`          | Sets filters with the operators of each type. |
| `group_by`, `groups`, `expand` | `grouping`, `tree`   | Group, read the groups and open them.         |
| `selection`, `select_cells`    | `ranges`             | Read and select cells.                        |
| `pivot`, `set_pivot`           | `pivoting`           | Read and set the pivot.                       |
| `edit`                         | `editing`, `edit`    | Changes cells.                                |
| `formulas`, `set_formulas`     | `formulas`           | Read and write formulas.                      |
| `page`                         | `pagination`         | Shows another page.                           |
| `chart`, `chart_data`          | `charting`           | Make a chart and read its numbers.            |
| `export`                       | `export`             | Downloads a CSV, Excel, PDF, PNG or SVG file. |
| `state`, `set_state`           | all grids            | Save the state of the grid and put it back.   |

- With `access: 'read'`, the tools only read.
- A change of data and a file need your `confirm`: `edit`, `export` and `actions` of the options.
- A column with `agent: false` is not in any tool.

## Styles

The grid sets the layout and no look. Its small defaults, such as the space at the sides of a cell, are in the layer `base` of CSS, so a class of Tailwind or of your own styles wins. Give it a height with `class` or `style`. Without a height, the grid is as tall as its rows.

```css
.orders {
	--hkg-bg: white;
	border: 1px solid #e5e5e5;
}

.orders [role='row'] > * {
	border-bottom: 1px solid #e5e5e5;
}

.orders [role='row'][aria-selected='true'] {
	--hkg-bg: #f5f5f5;
}
```

| Property            | What it colors                                                |
| ------------------- | ------------------------------------------------------------- |
| `--hkg-bg`          | The rows, the header and the pinned cells. It must be opaque. |
| `--hkg-fg`          | The text of the editors.                                      |
| `--hkg-pin-bg`      | The pinned cells, when they differ from the rows.             |
| `--hkg-group-bg`    | The group rows and the total rows.                            |
| `--hkg-range-color` | The selected cell ranges.                                     |

Use `data-focused` and `data-focus-visible` on a cell or a row, and `aria-selected` on a row. The full list is in the API reference.

## Usage guidelines

- Give each grid an `aria-label` or an `aria-labelledby`.
- Give the grid a height when the rows are many. A grid as tall as its rows makes all of them.
- Do not put the grid in a different scroll container. It scrolls inside itself.
- Give a new array when the items change, and a new object for each changed row. The grid never changes `items` for an edit.
- Give `interactive: true` to a column with a field. In the other columns a cell shows a different row after a scroll, so do not keep state inside their snippets.
- Give a fixed `width` to each column of a wide grid. Columns without a width share the space.
- Give `resizable`, `sortable` and `pin` only to the columns that need them.

## API reference

<ApiReference api={api} />
