---
title: Grid data
description: Filters, multi-column sort, column menus, server rows with groups, Excel, CSV and PDF export, file import, tree data and row details in the Svelte Grid.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Filter from './demos/filter.svelte';
	import filterSource from './demos/filter.svelte?highlight';
	import Server from './demos/server.svelte';
	import serverSource from './demos/server.svelte?highlight';
	import Files from './demos/files.svelte';
	import filesSource from './demos/files.svelte?highlight';
	import Details from './demos/details.svelte';
	import detailsSource from './demos/details.svelte?highlight';
	import Tree from './demos/tree.svelte';
	import treeSource from './demos/tree.svelte?highlight';
	import Columns from './demos/columns.svelte';
	import columnsSource from './demos/columns.svelte?highlight';
	import api from './api.json';
</script>

# Grid data

This page tells you how to find, load, move and save the data of a [DataGrid](/docs/datagrid). Each feature is a module that you import.

## Filter, sort and menus

Give `filtering` for the filters, `menus` for the menus of columns and cells, and `multiSort` as `sorting` for a sort by many columns.

<Demo source={filterSource}><Filter /></Demo>

```svelte
<script lang="ts">
	import { Grid, gridFor } from '@human-kit/ui/grid';
	import { filtering } from '@human-kit/ui/grid/filter';
	import { menus } from '@human-kit/ui/grid/menu';
	import { multiSort } from '@human-kit/ui/grid/sort';

	const grid = gridFor(orders, { filtering, menus, sorting: multiSort });
</script>

<Grid {grid} quickFilter={search} filterDisplay="both" aria-label="Orders" {columns} />
```

- The grid takes the type of a filter from the first value of the column. The `filter` option of a column changes it: `'text'`, `'number'`, `'date'`, `'boolean'`, `'set'` or `false`.
- `filterDisplay="row"` shows a field below each title. `"menu"` shows a button in each header. `"both"` shows the two.
- The filter is data that JSON can hold. Use `bind:filter` with a variable from `filterFor` to save it. A wrong field, operator or value type does not compile.
- `quickFilter` is a text that each row must contain. It ignores accents and case.
- A snippet `filter_<id>` is your own filter for one column.
- A click on a header sorts by that column. `Shift` with click adds a column to the sort.
- A right click, `Shift+F10`, the Menu key or a long press opens a menu. `headerMenu` and `cellMenu` change the items.
- `Alt+ArrowDown` in a header opens its menu, or its filter when the grid has no menus.

## Server rows

`serverRows` makes the `items` of a grid from a server. The sort, the filters, the quick filter, the groups, the totals and the page go to one `load(request)` function. The grid asks only for the rows that stay on the screen.

This demo has 100,000 orders in a server that the demo itself makes. Drag a column title to the panel to group on the server.

<Demo source={serverSource}><Server /></Demo>

- `row` makes a row from each value of the server. It is a function or a Standard Schema, and it gives the types of the rows, the columns and the request.
- `filter` and `sort` of the request are plain data. You can send the request as JSON.
- A server in TypeScript can run the same filter: `rows.filter(createFilter(rows, request.filter))`.
- A response is `{ rows, total }`, or `{ groups, total }` while `groupPath` has fewer values than `groupBy`.
- A block that never loaded shows a row with a **Retry** button. When a refresh fails, the old rows stay, and one message with **Retry** shows below the grid. The source tries each block four times before that.
- `signal`, the second argument of `load`, aborts a request that the grid does not need.
- `refresh` loads the rows again, and `apply` changes loaded rows with no request. The scroll, the focus and the selection stay.
- With `selectionMode="multiple"`, read the selection from the source. `selection` is `{ mode, keys }`, and `'exclude'` means all the rows except these keys.
- A filter of type `set` needs `filter.values`, because the grid cannot list the values of rows that did not load.
- A server that pushes changes calls `apply`, or `grid.transactions.push` for many changes. `onRangeChange` tells which rows are in view.

## Export and import

`exporting` adds `grid.exports.csv`, `xlsx` and `pdf`, and an **Export** item to the menus. `GridImport` is a button that opens a dialog for a file or for pasted cells.

<Demo source={filesSource}><Files /></Demo>

A file has what the grid shows. It keeps the visible columns in their order, the sort, the filters and the formats. It also has all the pages, and the groups with their totals. In Excel, numbers stay numbers and dates stay dates. The code that writes a file loads with the first export.

`GridImport` needs `items`, `columns` and `onImport`. The current rows give the type of each field, and the `edit` option of a column gives the checks of its values. `onImport` gets the correct rows and the problems of the other ones, with their types.

```ts
const columns = defineColumns(contacts, [
	{ accessorKey: 'name', header: 'Name' },
	{ accessorKey: 'budget', header: 'Budget', importNames: ['Amount'] }
]);
```

`printing` from `@human-kit/ui/grid/print` prints all the rows of the view with the header on each sheet. `grid.print()` starts it.

An Excel file can have more, when you ask for it:

```ts
await grid.exports.xlsx({
	formulas: true,
	notes: true,
	page: { size: 'a4', orientation: 'landscape', fitToWidth: true, repeatHeaders: true },
	protect: { password: 'orders', editable: ['quantity'] }
});
```

Formulas of cells and calculated columns stay formulas, and cell notes become notes of Excel. `cell` can give a link or a picture. The protection stops mistakes of the user. It is not a security control.

## Names, copies and find

Give `renaming` and `rename: true` to the columns that the user can rename. `duplicating` adds a copy of a column, and `finding` marks the matches of a text. `GridToolbar` shows the actions of the modules that the handle has.

In this demo, search for a client, or open the menu of a column.

<Demo source={columnsSource}><Columns /></Demo>

- `F2` on a header renames its column. `bind:columnNames` keeps the names.
- A copy has its own id, such as `total~1`. `bind:columnCopies` keeps the copies.
- `F3` goes to the next match. Find also reads the rows of closed groups, and opens them.
- `items` of the toolbar picks its groups, and takes your own snippets.

## Set filter

- `path` shows the values as a tree. For example, `filter: { type: 'set', path: (place) => place.split('/') }`.
- During a search, **Only these results** and **Add these results** change the filter with one press.
- A value that arrives after the user made the filter shows when the user unchecked values, and stays out when the user selected them. `newValues: 'show'` or `'hide'` fixes one rule.

## Details of rows

Give `detail` and write the snippet `rowDetail`. The grid measures the height of each detail. A `Grid` inside a detail has its own focus, keys and events.

<Demo source={detailsSource}><Details /></Demo>

- `hasDetail` tells which rows have a detail.
- `bind:detailKeys` holds the open rows. Use a variable from `keySet`.
- A detail that goes out of view is destroyed. Keep its data outside the snippet, or set `detailKeepAlive`.

## Tree data

Give `tree` and the rows in one of these forms.

| Form             | Props                                                            |
| ---------------- | ---------------------------------------------------------------- |
| Rows inside rows | `getChildren={(row) => row.children}`                            |
| A parent id      | `parentKey="parentId"`                                           |
| A path           | `getPath={(row) => row.path}`                                    |
| Lazy rows        | `hasChildren={(row) => row.count > 0}` and `loadChildren={load}` |

<Demo source={treeSource}><Tree /></Demo>

`ArrowRight` opens a closed row, and `ArrowLeft` closes it or goes to its parent. `*` opens all the rows of the level. An `aggregate` of a column gives a total to each row with rows inside.

## Columns and rows

These modules change the columns and the rows.

| Module         | What the user or the application gets                                                                     |
| -------------- | --------------------------------------------------------------------------------------------------------- |
| `columnMoving` | A drag of a header moves a column. `Ctrl`/`Cmd`+`Shift`+arrows on a header do the same.                   |
| `headerGroups` | Nested titles above columns, from `columnGroups`. A group can collapse, move and change its width.        |
| `rowPinning`   | `pinnedTopRows` and `pinnedBottomRows` stay in view.                                                      |
| `rowSpanning`  | A column with `rowSpan: true` joins the cells of rows with the same value.                                |
| `pagination`   | Pages of rows. Add `<GridPagination {grid} />` for the controls, built on [Pagination](/docs/pagination). |

A column also has `pin`, `resizable`, `minWidth` and `maxWidth`. Use `bind:columnOrder`, `bind:columnWidths`, `bind:hiddenColumns` and `bind:columnPins` to keep what the user changed. `defineState` from `@human-kit/ui/grid/data` turns that state into JSON and back.

## Cells and states

| Module         | What it does                                                                                 |
| -------------- | -------------------------------------------------------------------------------------------- |
| `tooltips`     | `cellTooltips` shows the full text of a cell that is cut.                                    |
| `notes`        | `cellNotes` gives notes to cells. `Shift+F2` opens the editor.                               |
| `overlays`     | With `loading`, `loadError` and `onRetry`: skeleton rows, a bar and an error with a new try. |
| `cellFlash`    | Marks the cells whose values change. With `flash: 'arrow'`, a number gets an arrow.          |
| `transactions` | `grid.transactions.push` applies many changes in each second, one time for each frame.       |
| `aligned`      | Grids from the same `gridAlignment()` scroll and resize together.                            |

## API reference

<ApiReference api={api} />
