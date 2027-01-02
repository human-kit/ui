---
title: DataGrid
description: A Svelte 5 data grid for large data — virtualized rows and columns, types inferred from your items, keyboard and screen reader support, and optional modules for edits, filters, groups, pivot, charts and export.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import ColumnSizes from './demos/column-sizes.svelte';
	import columnSizesSource from './demos/column-sizes.svelte?highlight';
	import HeaderGroups from './demos/header-groups.svelte';
	import headerGroupsSource from './demos/header-groups.svelte?highlight';
	import ColumnsTools from '../grid-data/demos/columns.svelte';
	import columnsToolsSource from '../grid-data/demos/columns.svelte?highlight';
	import Spans from './demos/spans.svelte';
	import spansSource from './demos/spans.svelte?highlight';
	import Sparklines from './demos/sparklines.svelte';
	import sparklinesSource from './demos/sparklines.svelte?highlight';
	import Notes from './demos/notes.svelte';
	import notesSource from './demos/notes.svelte?highlight';
	import Large from './demos/large.svelte';
	import largeSource from './demos/large.svelte?highlight';
	import Heights from './demos/heights.svelte';
	import heightsSource from './demos/heights.svelte?highlight';
	import Sections from './demos/sections.svelte';
	import sectionsSource from './demos/sections.svelte?highlight';
	import PinnedRows from './demos/pinned-rows.svelte';
	import pinnedRowsSource from './demos/pinned-rows.svelte?highlight';
	import RowDragging from './demos/row-dragging.svelte';
	import rowDraggingSource from './demos/row-dragging.svelte?highlight';
	import Tree from '../grid-data/demos/tree.svelte';
	import treeSource from '../grid-data/demos/tree.svelte?highlight';
	import Details from '../grid-data/demos/details.svelte';
	import detailsSource from '../grid-data/demos/details.svelte?highlight';
	import Selection from './demos/selection.svelte';
	import selectionSource from './demos/selection.svelte?highlight';
	import Navigation from './demos/navigation.svelte';
	import navigationSource from './demos/navigation.svelte?highlight';
	import Ranges from './demos/ranges.svelte';
	import rangesSource from './demos/ranges.svelte?highlight';
	import CellMenu from './demos/cell-menu.svelte';
	import cellMenuSource from './demos/cell-menu.svelte?highlight';
	import MultiSort from './demos/multi-sort.svelte';
	import multiSortSource from './demos/multi-sort.svelte?highlight';
	import Filter from '../grid-data/demos/filter.svelte';
	import filterSource from '../grid-data/demos/filter.svelte?highlight';
	import FilterTypes from './demos/filter-types.svelte';
	import filterTypesSource from './demos/filter-types.svelte?highlight';
	import Pages from './demos/pages.svelte';
	import pagesSource from './demos/pages.svelte?highlight';
	import Edit from '../grid-editing/demos/edit.svelte';
	import editSource from '../grid-editing/demos/edit.svelte?highlight';
	import EditModes from './demos/edit-modes.svelte';
	import editModesSource from './demos/edit-modes.svelte?highlight';
	import Formulas from './demos/formulas.svelte';
	import formulasSource from './demos/formulas.svelte?highlight';
	import Groups from '../grid-analysis/demos/groups.svelte';
	import groupsSource from '../grid-analysis/demos/groups.svelte?highlight';
	import Calculations from '../grid-analysis/demos/calculations.svelte';
	import calculationsSource from '../grid-analysis/demos/calculations.svelte?highlight';
	import Pivot from '../grid-analysis/demos/pivot.svelte';
	import pivotSource from '../grid-analysis/demos/pivot.svelte?highlight';
	import Chart from '../grid-analysis/demos/chart.svelte';
	import chartSource from '../grid-analysis/demos/chart.svelte?highlight';
	import Panels from '../grid-analysis/demos/panels.svelte';
	import panelsSource from '../grid-analysis/demos/panels.svelte?highlight';
	import Server from '../grid-data/demos/server.svelte';
	import serverSource from '../grid-data/demos/server.svelte?highlight';
	import Live from './demos/live.svelte';
	import liveSource from './demos/live.svelte?highlight';
	import Files from '../grid-data/demos/files.svelte';
	import filesSource from '../grid-data/demos/files.svelte?highlight';
	import Print from './demos/print.svelte';
	import printSource from './demos/print.svelte?highlight';
	import States from './demos/states.svelte';
	import statesSource from './demos/states.svelte?highlight';
	import SavedState from './demos/saved-state.svelte';
	import savedStateSource from './demos/saved-state.svelte?highlight';
	import Aligned from './demos/aligned.svelte';
	import alignedSource from './demos/aligned.svelte?highlight';
	import Rtl from './demos/rtl.svelte';
	import rtlSource from './demos/rtl.svelte?highlight';
	import Agent from './demos/agent.svelte';
	import agentSource from './demos/agent.svelte?highlight';
	import api from './api.json';
</script>

# DataGrid

A data grid for a large number of rows and columns. You configure it with one `columns` array, and it makes only the cells that the user sees. Each feature is a module: what you do not use stays out of your bundle.

<Demo source={heroSource}><Hero /></Demo>

Each function below has its own demo and its code. For a short table with native `table` elements, use [Table](/docs/table).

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

## Columns and cells

### Resize, move, pin and hide

Give `columnMoving` and `menus`. Drag the edge of a header to change its width, or double-click the edge to fit the content. Drag a header to move its column. The menu of a header pins, hides and sorts, and **Columns** opens the list of all of them.

<Demo source={columnSizesSource}><ColumnSizes /></Demo>

### Header groups

`headerGroups` puts titles above the columns, from `columnGroups`. Press the arrow of a quarter to hide its months and keep only the total.

<Demo source={headerGroupsSource}><HeaderGroups /></Demo>

### Names, copies and find

`renaming` lets the user change the title of a column, and `duplicating` adds a copy of it. `finding` marks the matches of a text, and `F3` goes to the next one.

<Demo source={columnsToolsSource}><ColumnsTools /></Demo>

### Cells over more rows or columns

With `rowSpan: true` and `rowSpanning`, equal values that are next to each other have one cell. `colSpan` takes a row and gives the number of columns that its cell covers.

<Demo source={spansSource}><Spans /></Demo>

### Small charts

`sparklineCell` draws a [Sparkline](/docs/chart-sparkline) in each cell, with no component for each row.

<Demo source={sparklinesSource}><Sparklines /></Demo>

### Notes and full text

`cellTooltips` shows the full text of a cell that is cut. A mouse rests on the cell, and a finger taps it. `cellNotes` puts a note on a cell: use the menu of the cell, or `Shift+F2`.

<Demo source={notesSource}><Notes /></Demo>

## Rows

### Large data

The grid makes only the rows and the columns in view, and uses the same nodes again during a scroll. This demo has 100,000 rows and 200 columns.

<Demo source={largeSource}><Large /></Demo>

For more rows, give a `Source` to `items` in place of an array. `columnar` keeps the data in typed arrays, and `serverRows` loads blocks of rows.

### Row height

`rowHeight` is a number, `'auto'`, or a function of the row. The function keeps a large list fast, because the grid does not measure the rows.

<Demo source={heightsSource}><Heights /></Demo>

### Section rows

A section row covers all the columns. Give `isSection` and the snippet `section`. The type guard gives each kind of row its own type.

<Demo source={sectionsSource}><Sections /></Demo>

### Pinned rows and row numbers

`rowPinning` keeps `pinnedTopRows` and `pinnedBottomRows` in view. `rowNumbers()` is a column with the position of each row.

<Demo source={pinnedRowsSource}><PinnedRows /></Demo>

### Row dragging

`rowDragging` moves rows with the mouse, touch or keys. `Enter` on a handle picks the row up, the arrows select the place, and `Enter` drops it. Grids of the same `rowDragGroup` exchange rows.

<Demo source={rowDraggingSource}><RowDragging /></Demo>

### Tree data

`tree` shows rows inside rows. `ArrowRight` opens a row, `ArrowLeft` closes it, and `*` opens all the rows of the level.

<Demo source={treeSource}><Tree /></Demo>

### Details of a row

`detail` opens a panel below a row, from the snippet `rowDetail`. A grid inside it has its own focus, keys and events.

<Demo source={detailsSource}><Details /></Demo>

## Selection and keyboard

### Row selection

`selectionMode` and `selectionBehavior` tell what a click does. `isRowDisabled` keeps a row out of the selection: here, the late orders.

<Demo source={selectionSource}><Selection /></Demo>

### Keyboard navigation

With `"grid"`, the arrow keys go from cell to cell. With `"row"`, they go from row to row. `Enter` on a row, or a click, calls `onRowAction`.

<Demo source={navigationSource}><Navigation /></Demo>

### Cell ranges

Give `ranges`. Drag over cells, or use `Shift` with the arrows. `Ctrl+C` and `Ctrl+V` work with a spreadsheet, and the square handle fills cells. `GridStatusBar` shows the sum and the average.

<Demo source={rangesSource}><Ranges /></Demo>

### Menus and events

`cellMenu` and `headerMenu` change the items of the menus. `rowEvents`, `cellEvents` and `headerEvents` give your handlers the row and the column, not a DOM node.

<Demo source={cellMenuSource}><CellMenu /></Demo>

## Sort, filter and pages

### Sort by many columns

Give `multiSort` as `sorting`. A click sorts by one column, and `Shift` with a click adds one more.

<Demo source={multiSortSource}><MultiSort /></Demo>

### Filters

`filtering` gives each column a filter for its type. Search all the columns, open the menu of a header, or press **Builder** to join conditions with _and_ and _or_.

<Demo source={filterSource}><Filter /></Demo>

### Types of filter

`filterDisplay` shows the filters in a row, in the header, or in both. Write `>20` below **Units**. The list of **Place** is a tree, and the list of **Due** has years and months.

<Demo source={filterTypesSource}><FilterTypes /></Demo>

### Pages

`pagination` cuts the rows into pages, and `GridPagination` has the controls. With `pageSize="auto"`, a page has the rows that fit.

<Demo source={pagesSource}><Pages /></Demo>

## Edit

### Edit cells

Give `editing`, and `edit` to each column that the user can change. This demo has checks, a list with search and your own editors. **Server fails** makes the next save fail, and the old value comes back.

<Demo source={editSource}><Edit /></Demo>

The [Editing](/docs/grid-editing) page has all the options.

### Cell, row or batch

`editMode` tells when the changes save: after each cell, when the focus leaves the row, or all together. `Ctrl+Z` and `Ctrl+Y` undo and redo.

<Demo source={editModesSource}><EditModes /></Demo>

### Formulas

`createFormulas` calculates columns and cells. Change a quantity, or write `=[qty]*[price]*0.9` in a total. `FormulaBar` shows the formula of the cell with the focus.

<Demo source={formulasSource}><Formulas /></Demo>

## Groups, pivot and charts

### Row groups and totals

`grouping` groups the rows by the columns in `groupBy`. Drag a title to the panel to add a level. `aggregate` gives a column its total.

<Demo source={groupsSource}><Groups /></Demo>

### Calculations of the user

The user can add a column from an expression, show the values as a percentage, and change the total of a group.

<Demo source={calculationsSource}><Calculations /></Demo>

### Pivot

`pivoting` puts the values of one field in rows, and of another one in columns. Open the **Pivot** tab to change it. A double click on a value shows its rows.

<Demo source={pivotSource}><Pivot /></Demo>

### Charts

`charting` makes a chart from the rows, the selected cells, the groups or the pivot. Drag over some cells to chart them.

<Demo source={chartSource}><Chart /></Demo>

### Side bar and status bar

`GridSideBar` has the panels of the modules that are on: columns, filters, groups, pivot and chart.

<Demo source={panelsSource}><Panels /></Demo>

The [Analysis](/docs/grid-analysis) page has all the options.

## Data in and out

### Rows from a server

`serverRows` loads only the rows on the screen. The sort, the filters, the groups and the totals go to one `load(request)`. This demo has 100,000 orders.

<Demo source={serverSource}><Server /></Demo>

### Live data

`grid.transactions.push` applies many changes in each second, one time for each frame. `cellFlash` marks the cells that change.

<Demo source={liveSource}><Live /></Demo>

### Export and import

`exporting` makes Excel, CSV and PDF files with what the grid shows. `GridImport` reads a file or pasted cells, and shows the problems before it adds the rows.

<Demo source={filesSource}><Files /></Demo>

### Print

`printing` prints all the rows of the view, with the header on each sheet.

<Demo source={printSource}><Print /></Demo>

### States of a load

`overlays` shows skeleton rows, a bar while rows load again, and an error with a new try. `empty` is the text of a grid with no rows.

<Demo source={statesSource}><States /></Demo>

### Saved state

`defineState` turns the order, the widths, the sort and the filters into JSON, and reads them back.

<Demo source={savedStateSource}><SavedState /></Demo>

## More

### Grids that move together

Grids with the same `gridAlignment()` scroll to the side and resize together.

<Demo source={alignedSource}><Aligned /></Demo>

### Right to left

The grid follows the direction of the page. The arrow keys, the pins and the menus change sides.

<Demo source={rtlSource}><Rtl /></Demo>

### Agents

With the `agent` prop, the grid gives tools to an agent through WebMCP, when the browser has it.

<Demo source={agentSource}><Agent /></Demo>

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

## Definition of the columns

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
- The server sends the rows that the height of the grid shows. A `cell` renderer can have `first`, a function that gives the HTML of the cell for the server.
- A grid far from the view shows the rows of the server. It starts when the view comes near it, when the browser is free, or when you call a method of its handle.

## Styles

The grid sets the layout and no look. Its small defaults, such as the space at the sides of a cell, are in the layer `base` of CSS. Thus a class of Tailwind or of your own styles wins. Give it a height with `class` or `style`. Without a height, the grid is as tall as its rows.

```css
.orders {
	--hkg-bg: white;
	border: 1px solid #e5e5e5;
}

.orders [role='row'] > * {
	border-bottom: 1px solid #e5e5e5;
}

.orders [role='row'][data-selected='true'] {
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
| `--hkg-accent`      | The focus, the drop lines and the marks.                      |

The menus, the panels, the dialogs and the bars of the modules have one look. They are made of the components of this library. Set these properties on `:root`, because a menu and a dialog are at the end of the page.

| Property        | What it changes                                                |
| --------------- | -------------------------------------------------------------- |
| `--hkg-ink`     | The text, the main button, and the fill of a check.            |
| `--hkg-paper`   | The background of a field, a menu and a panel.                 |
| `--hkg-radius`  | The corners of the buttons, the fields and the panels.         |
| `--hkg-control` | The height of a button and a field with a mouse, `2rem`.       |
| `--hkg-touch`   | The height of a button and a field with a finger, `2.75rem`.   |

On a phone, the menus and the panels are sheets at the bottom of the screen.

`data-overflow` on the grid is `start`, `end` or the two while more columns are past that edge. The demos draw a fade from it.

Use `data-focused` and `data-focus-visible` on a cell or a row, and `data-selected` on a row. The full list is in the API reference.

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
