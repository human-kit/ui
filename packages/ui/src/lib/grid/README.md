<!-- markdownlint-disable MD010 -->

# Grid

## Description

`Grid` is a data grid for a large number of rows and columns. You configure it with one `columns` array, and it makes only the cells that the user sees. It has the keyboard and selection rules of `Table`.

Use `Table` for a short table that you compose with parts. Use `Grid` when the data is long, wide, or changes frequently.

## Anatomy

```svelte
<script lang="ts">
	import { Grid, keySet } from '@human-kit/ui/grid';
	import { orders } from './orders.js';

	let selectedKeys = $state.raw(keySet());
	const total = $derived(orders.reduce((sum, order) => sum + order.amount, 0));
</script>

{#snippet sum()}<strong>{total}</strong>{/snippet}

<Grid
	items={orders}
	aria-label="Orders"
	selectionMode="multiple"
	bind:selectedKeys
	style="height: 480px"
	columns={[
		{ id: 'select', kind: 'selection', width: 44, pin: 'left' },
		{ accessorKey: 'customer', header: 'Customer', rowHeader: true, sortable: true },
		{ accessorKey: 'status', header: 'Status' },
		{ accessorKey: 'amount', header: 'Amount', format: (amount) => amount.toFixed(2) }
	]}
	footer={[{ customer: 'Total', amount: sum }]}
>
	{#snippet cell_status({ value })}<Badge>{value}</Badge>{/snippet}
</Grid>
```

The HTML of the server has the text of the first rows, with the widths of the columns. It also keeps the room
for the filter row, the groups of titles, the status bar and the rail of the side bar. `GroupPanel`, `PivotPanel`
and `GridChart` render an empty box of their own size on the server. Thus nothing moves at mount.

## The handle

`gridFor(items, modules)` gives the handle of a grid. Use it when your code reads or changes the grid from
outside: a button, a toolbar, a panel. The handle exists from the start, so it is a `const`, with no `$state`
and no `bind:`. It holds the items and the modules, and `<Grid {grid}>` takes them from it.
Without modules, the columns can be the second argument: `gridFor(orders, columns)`.

```svelte
<script lang="ts">
	import { Button } from '@human-kit/ui/button';
	import { Grid, gridFor } from '@human-kit/ui/grid';
	import { applyEdits, editing } from '@human-kit/ui/grid/edit';
	import { exporting } from '@human-kit/ui/grid/export';
	import { filtering } from '@human-kit/ui/grid/filter';
	import { GridPagination, pagination } from '@human-kit/ui/grid/pagination';
	import { orders as first } from './orders.js';

	let orders = $state.raw(first);
	const grid = gridFor(() => orders, { editing, filtering, exporting, pagination });
</script>

<Button.Root onclick={() => grid.exports.xlsx()}>Excel</Button.Root>
<Button.Root disabled={!grid.edit.canUndo} onclick={() => grid.edit.undo()}>Undo</Button.Root>
<p>{grid.selectedRows.length} selected</p>

<Grid
	{grid}
	aria-label="Orders"
	selectionMode="multiple"
	onEdit={(edits) => (orders = applyEdits(orders, edits))}
	columns={[
		{ accessorKey: 'customer', header: 'Customer', edit: true },
		{ accessorKey: 'amount', header: 'Amount' }
	]}
/>
<GridPagination {grid} />
```

- **Items.** An array or a source. When they come from state, a prop or a `$derived`, give a function, such as
  `() => orders`.
- **Modules.** Their names are those of the props of `<Grid>`, and so are their variants, such as
  `sorting: multiSort` or `rowDragging: rowDraggingWith({ group })`. `<Grid {grid}>` then takes no `items`
  and no module. The handle reads the modules one time.
- **Types.** The handle has the members of its modules and no other: without `exporting`, `grid.exports`
  does not compile. A module with a condition, such as `exporting: admin ? exporting : undefined`, gives a
  member that can be `undefined`. A prop of a module, such as `onEdit` or `groupBy`, compiles only when the
  module is on. This is also true for a `<Grid>` with no handle.
- **State is reactive** in Svelte: `selection`, `selectedRows`, `sort`, `hiddenColumns`, `count`, `active`,
  `range` and the state of each module, such as `grid.edit.canUndo` or `grid.pagination.page`.
- **Before the mount** and on the server, `mounted` is `false` and the values are empty: no selection, no
  columns and no undo. `count` is the number of items.
- **A method that acts** needs a mounted grid. Call it from an event or an effect. Before the mount, and
  after the grid goes away, it throws an error with its name. It never does nothing in silence.
- **One handle is for one `<Grid>`.** A second `<Grid>` with the same handle at the same time throws. A
  `<Grid>` that takes the place of the first one, for example in a `{#key}` block, is correct.

The handle also has these members. For the element of the grid, use `bind:element`.

- **State:** `mounted`, `items`, `columns`, `visibleColumns`, `columnWidths`.
- **Rows:** `rowAt`, `rowByKey`, `keyAt`, `indexOfKey`, `locate`, `valueAt`, `textAt`, `find`.
- **Focus and scroll:** `focus`, `focusRow`, `scrollToRow`, `scrollToIndex`, `pressRow`.
- **Sort, selection and filter:** `setSort`, `toggleSort`, `selectAll`, `clearSelection`, `setSelectedKeys`,
  `setFilter`.
- **Columns:** `setHiddenColumns`, `setColumnWidth`, `setColumnWidths`, `autoSizeColumn`.
- **Other:** `announce`, `withAllRows`, `refresh`.

| Member         | Module                        |
| -------------- | ----------------------------- |
| `edit`         | `editing`                     |
| `ranges`       | `ranges`                      |
| `expansion`    | `grouping`, `tree`, or server |
| `details`      | `detail`                      |
| `sorting`      | `sorting`                     |
| `filtering`    | `filtering`                   |
| `menus`        | `menus`                       |
| `pagination`   | `pagination`                  |
| `transactions` | `transactions`, or server     |
| `notes`        | `notes`                       |
| `exports`      | `exporting`                   |
| `print`        | `printing`                    |
| `pivot`        | `pivoting`                    |
| `formulas`     | `formulas`                    |
| `chart`        | `charting`                    |
| `names`        | `renaming`                    |
| `copies`       | `duplicating`                 |
| `calculated`   | `calculating`                 |
| `shownValues`  | `showingValues`               |
| `groupEdit`    | `groupEditing`                |
| `finder`       | `finding`                     |

`GroupPanel`, `PivotPanel`, `FormulaBar` and `GridPagination` take the handle. A handle without their module
does not compile.

A grid that nothing reads from outside needs no handle: `<Grid {items} {columns}>`, with each module as a
prop.

## Columns

A column has one of three forms.

| Form                             | The value of a cell                                                        |
| -------------------------------- | -------------------------------------------------------------------------- |
| `{ accessorKey: 'total' }`       | The field `total`. The id of the column is `total`, or the `id` you give.  |
| `{ id: 'vat', accessor: (row) }` | The result of `accessor`.                                                  |
| `{ id: 'actions' }`              | No value. When the `id` is the name of a field, the cell shows that field. |

### Content of a column

A snippet with the name `cell_<id>` is the content of the body cells of the column `<id>`. A snippet with the name `header_<id>` is the content of its header. Put them inside `<Grid>`, or give them as props.

```svelte
<Grid items={orders} aria-label="Orders" columns={[{ accessorKey: 'status' }, { id: 'actions' }]}>
	{#snippet header_actions()}<span class="sr-only">Actions</span>{/snippet}
	{#snippet cell_actions({ row })}<Button.Root onclick={() => open(row)}>Open</Button.Root
		>{/snippet}
</Grid>
```

- `cell_<id>` gets `{ row, column, id, value, key, index, selected }`. `header_<id>` gets `{ column, id, sort }`.
- The snippet of the grid has priority over `renderCell`, `cellComponent` and `renderHeader` of the column.
- An id that is not a valid name, such as `unit-price`, cannot have a snippet with this form. Use `renderCell` and `renderHeader`.
- The server markup has the text of each cell. The snippets mount in the browser.
- A boolean shows `Yes` or `No` in the language of `locale`. Change the two texts with `messages.yes` and `messages.no`.

### Row heights

`rowHeight` is a number, `'auto'` or a function of the row. With a function, each row has its own height.
`undefined` gives `estimatedRowHeight`, or 32. The grid reads the function for each row when the list
changes, also for the rows that do not show. Thus the scrollbar is correct from the start.

```svelte
<Grid {items} {columns} aria-label="Orders" rowHeight={(order) => (order.note ? 56 : undefined)} />
```

A group row, a total row and a section row do not call the function.

### Cells over more than one column

`colSpan` on a column gives the number of columns that the cell of a row covers.

```ts
{ accessorKey: 'note', colSpan: (order) => (order.cancelled ? 3 : 1) }
```

The cells under it do not show. The keys of the grid go past them. A copy, the status of a selection and
find do not read them, and a paste, a fill or a clear does not change them. An XLSX and a PDF export merge
the cells, and a CSV export leaves them empty. A span does not cross from the pinned columns to the other
columns. A grid with `colSpan` mounts all its columns. A range of cells does not grow to the width of a
span. The totals of a column still count the value under a span.

### Vertical alignment

With a fixed `rowHeight`, the grid centers the content of the header, body and foot cells. With `rowHeight="auto"`, the content stays at the top. A cell with only text gets its position from a `line-height` equal to the height inside its row. Any other cell uses `align-content`, and keeps the line height that it inherits. The rules of the grid have no specificity, so one class is sufficient to change both:

```css
:global(.orders [role='gridcell']) {
	line-height: normal;
	align-content: start;
}
```

## Types

The grid gets all the types from `items` and `columns`. Your code needs no type annotation and no `as`. A wrong field, column id, column property or snippet name does not compile.

- A column of a field gives the type of the field to `format` and to its snippets. This also applies when the column has a different `id`.
- A column with `accessor` gives the type of its result to its snippets and to `cellEvents`.
- In `cellEvents` and `cellAttributes`, a check of `id` gives the type of `value`.

A column that is directly in the array gives `unknown` to the `value` of its own `format`. TypeScript cannot read the result of `accessor` there. Use `defineColumn` for that column:

```svelte
<Grid
	items={orders}
	aria-label="Orders"
	columns={[
		{ accessorKey: 'client' },
		defineColumn(orders, {
			id: 'vat',
			accessor: (order) => order.amount * 0.2,
			format: (vat) => vat.toFixed(2)
		})
	]}
/>
```

Some lists do not tell the ids. Then the other names are also correct, and their values are `unknown`:

- An `id` from a variable of type `string`, such as `months.map((id) => ({ id, accessor }))`.
- An array with the type annotation `GridColumn[]`. Use `defineColumns` to keep the types.
- A column that is in a spread of the array, such as `...(admin ? [{ id: 'admin' }] : [])`. TypeScript gives no types to the functions of such a column. For columns with a condition, make them with `defineColumns` and spread that list:

```ts
const adminColumns = defineColumns(orders, [
	{ accessorKey: 'cost', format: (cost) => cost.toFixed(2) }
]);
const columns = defineColumns(orders, [{ accessorKey: 'client' }, ...(admin ? adminColumns : [])]);
```

### Columns outside the markup

Use `defineColumns`. Without it, TypeScript does not know the type of the rows.

```svelte
<script lang="ts">
	import { defineColumns, Grid } from '@human-kit/ui/grid';
	import { orders } from './orders.js';

	const columns = defineColumns(orders, [
		{ accessorKey: 'amount', format: (amount) => amount.toFixed(2) },
		{ id: 'vat', accessor: (order) => order.amount * 0.2 }
	]);
</script>

<Grid items={orders} {columns} aria-label="Orders" />
```

### Columns with ids that are not fields

Give the columns to `<Grid>`. Your code can use the id of a computed column in the handle, such as
`grid.setSort({ column: 'vat', direction: 'ascending' })`. For that, give the columns to `gridFor` as the
third argument. `<Grid {grid}>` then takes them from the handle.

```ts
const columns = defineColumns(orders, [
	{ accessorKey: 'client' },
	{ id: 'vat', accessor: (order) => order.amount * 0.2 }
]);
// With modules: gridFor(orders, { exporting }, columns)
const grid = gridFor(orders, columns);
```

### Variables for `bind:`

Read and change the state through the handle. Use `bind:` only when the application holds a part of the
state, for example to save it. Such a variable needs a first value with a type.

| Binding               | First value                                                        |
| --------------------- | ------------------------------------------------------------------ |
| `bind:selectedKeys`   | `$state.raw(keySet())`.                                            |
| `bind:sortDescriptor` | `$state.raw(sortFor(orders))`, or with a first sort as argument 2. |
| `bind:selectedRanges` | `$state.raw(rangesFor(orders))`, or `rangesFor(orders, columns)`.  |

With `columns`, such a variable accepts only their ids. If the rows come from a prop or a `$derived`, give a
function: `sortFor(() => orders)`. Svelte warns when a script reads one of them directly.

### Section rows

With a type guard in `isSection`, the section rows and the other rows have different types. With TypeScript 5.5 or newer, a comparison such as `line.kind === 'group'` is a type guard without a type annotation. `section`, `sectionText`, `sectionClass`, `sectionAttributes` and `sectionEvents` get a section row. All the other props get the other rows. If you write `isSection` as an arrow function in the markup, write it before the other functions of a row, such as `rowClass`. If not, the types of the rows are wrong and the code does not compile.

```svelte
<Grid
	items={lines}
	aria-label="Order lines"
	isSection={(line) => line.kind === 'group'}
	columns={[{ accessorKey: 'amount', format: (amount) => amount.toFixed(2) }]}
>
	{#snippet section({ row })}{row.title}{/snippet}
</Grid>
```

## API reference

### Grid

Name: `Grid`

Description: The grid. It extends `Table.Root` props with the props below.

| Prop                    | Type                                  | Default  | Description                                                                                           |
| ----------------------- | ------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------- |
| `items`                 | `readonly T[] \| Source<T>`           | -        | The rows. Each row needs an `id`, or use `getKey`. A `Source` can load its rows later.                |
| `columns`               | `GridColumn<T>[]`                     | -        | The columns.                                                                                          |
| `cell_<id>`             | `Snippet<[CellCtx]>`                  | -        | The content of the body cells of one column.                                                          |
| `header_<id>`           | `Snippet<[HeaderCtx]>`                | -        | The content of the header of one column.                                                              |
| `rowHeight`             | `number \| 'auto' \| (row) => number` | `32`     | See [Row heights](#row-heights).                                                                      |
| `estimatedRowHeight`    | `number`                              | `32`     | The height of a row before the grid measures it, for `rowHeight="auto"`.                              |
| `fit`                   | `boolean`                             | -        | Makes the grid as tall as its rows. This is the default when its parent gives it no height.           |
| `manualSort`            | `boolean`                             | `false`  | With `true`, the application sorts `items`.                                                           |
| `isSection`             | `(row: T) => boolean`                 | -        | Makes a row a section row. Use it with `section`, `sectionHeight` and `onSectionAction`.              |
| `isRowDisabled`         | `(row: T) => boolean`                 | -        | Disables a row, the same as its key in `disabledKeys`.                                                |
| `rowAttributes`         | `(row: T, index: number) => object`   | -        | Attributes for a body row. It can read state. See the note on `false` below.                          |
| `sectionAttributes`     | `(row: T, index: number) => object`   | -        | Attributes for a section row, such as `aria-expanded`.                                                |
| `rowClass`              | `(row: T) => string`                  | -        | The class of a body row.                                                                              |
| `sectionClass`          | `(row: T) => string`                  | -        | The class of a section row.                                                                           |
| `cellAttributes`        | `(cell: AnyCell<T>) => object`        | -        | Attributes for a cell. It can read state.                                                             |
| `rowEvents`             | `RowEvents<T>`                        | -        | Handlers for the events of the rows.                                                                  |
| `cellEvents`            | `CellEvents<T>`                       | -        | Handlers for the events of the cells.                                                                 |
| `headerEvents`          | `HeaderEvents<T>`                     | -        | Handlers for the events of the header cells.                                                          |
| `sectionEvents`         | `SectionEvents<T>`                    | -        | Handlers for the events of the section rows.                                                          |
| `footerEvents`          | `FooterEvents<T>`                     | -        | Handlers for the events of the foot cells.                                                            |
| `footer`                | `GridFooterRow[]`                     | -        | The rows of the foot: a text or a snippet for each column id.                                         |
| `renderCheckbox`        | `Snippet<[CheckboxCtx]>`              | -        | The content of the selection checkboxes.                                                              |
| `renderResizer`         | `Snippet<[{ column }]>`               | -        | The content of the resize handles.                                                                    |
| `agent`                 | `GridAgentOptions`                    | -        | Gives tools to an agent through WebMCP, when the browser has it.                                      |
| `charting`              | `typeof charting`                     | -        | Charts of the grid. See "Charts".                                                                     |
| `chart`                 | `ChartModel`                          | -        | The settings of the chart. Bindable, with `charting`.                                                 |
| `editing`               | `GridPlugin`                          | -        | Makes cells editable. Import it from `@human-kit/ui/grid/edit`. See Edit cells.                       |
| `onEdit`                | `(edits, request) => unknown`         | -        | Gets each change of the cells.                                                                        |
| `editMode`              | `'cell' \| 'row' \| 'batch'`          | `'cell'` | When the changes go to `onEdit`.                                                                      |
| `onStage`               | `(edits) => void`                     | -        | The changes that wait, in the batch mode.                                                             |
| `editMessages`          | `Partial<GridEditMessages>`           | -        | The messages of the editors.                                                                          |
| `edit_<id>`             | `Snippet<[EditCtx]>`                  | -        | The editor of one column.                                                                             |
| `onRowAction`           | `(key, row) => void`                  | -        | The main action of a row: a click, or `Enter`. See Edit cells for a cell that can be edited.          |
| `ranges`                | `GridPlugin`                          | -        | Lets the user select rectangles of cells. Import it from `@human-kit/ui/grid/range`. See Cell ranges. |
| `selectedRanges`        | `CellRange[]`                         | -        | The selected ranges. The last one is the active one. You can bind it.                                 |
| `defaultSelectedRanges` | `CellRange[]`                         | -        | The first ranges, when `selectedRanges` has no value.                                                 |
| `onCellSelectionChange` | `(ranges) => void`                    | -        | Gets the ranges after each change.                                                                    |
| `copyOptions`           | `RangeCopyOptions`                    | -        | How `Ctrl+C` writes the cells.                                                                        |
| `rangeStatus`           | `Snippet<[RangeSummary]>`             | -        | The totals of the selected cells. It shows after the grid.                                            |
| `rangeMessages`         | `Partial<GridRangeMessages>`          | -        | The messages of the ranges.                                                                           |
| `filtering`             | `GridPlugin`                          | -        | Filters in the grid. Import it from `@human-kit/ui/grid/filter`. See Filtering.                       |
| `filter`                | `FilterModel<T>`                      | -        | The filter, as data. You can bind it. `onFilterChange` gets the changes.                              |
| `quickFilter`           | `string`                              | -        | The text that each row must contain. You can bind it.                                                 |
| `sorting`               | `GridPlugin`                          | -        | A sort by many columns. Import it from `@human-kit/ui/grid/sort`. See Sort by many columns.           |
| `sortDescriptors`       | `SortDescriptor[]`                    | -        | The keys of that sort, the first one first. You can bind it.                                          |
| `menus`                 | `GridPlugin`                          | -        | Menus and the column chooser. Import it from `@human-kit/ui/grid/menu`. See Menus.                    |
| `columnOrder`           | `string[]`                            | -        | The ids of the columns, in their order. You can bind it.                                              |
| `columnPins`            | `object`                              | -        | `'left'`, `'right'` or `null` for each column id. You can bind it.                                    |
| `grid`                  | `GridHandle`                          | -        | The handle from `gridFor`, in place of `items` and of the module props. See The handle.               |

In `rowAttributes`, `sectionAttributes`, `cellAttributes` and `headerAttributes`, a `false` value removes the attribute. For `aria-*`, `draggable`, `spellcheck` and `contenteditable`, the grid writes `"false"`.

## Columns that the user changes

Each of these modules is optional. A grid without a module does not load its file. With `menus`, each module adds its items to the menus.

```svelte
<script lang="ts">
	import { calculating } from '@human-kit/ui/grid/calculated';
	import { duplicating } from '@human-kit/ui/grid/duplicate';
	import { editing } from '@human-kit/ui/grid/edit';
	import { finding } from '@human-kit/ui/grid/find';
	import { groupEditing } from '@human-kit/ui/grid/group-edit';
	import { grouping } from '@human-kit/ui/grid/group';
	import { menus } from '@human-kit/ui/grid/menu';
	import { renaming } from '@human-kit/ui/grid/rename';
	import { showingValues } from '@human-kit/ui/grid/show-as';
	import { GridToolbar } from '@human-kit/ui/grid/toolbar';
	import { Grid, gridFor } from '@human-kit/ui/grid';

	const grid = gridFor(
		() => orders,
		{
			menus,
			renaming,
			duplicating,
			calculating,
			showingValues,
			finding,
			grouping,
			editing,
			groupEditing
		},
		[
			{ accessorKey: 'client', rename: true },
			{ accessorKey: 'country', edit: true, groupEdit: 'rename' },
			{ accessorKey: 'price', aggregate: 'sum', edit: true, groupEdit: 'proportional' }
		]
	);
</script>

<GridToolbar {grid} />
<Grid {grid} aria-label="Orders" />
```

A column option without its module is a type error.

### Names

`renaming` lets the user rename a column that has `rename: true`, and a group of columns that has it. The user presses `F2` on the header, or uses the menu. For a group of columns, a double click and a long press also work. An empty name gives back the first one. `grid.names.rename('price', 'Cost')` does the same from code. Bind `columnNames` and `columnGroupNames` to keep the names.

### Copies

`duplicating` adds "Duplicate column" to the menu of a column. A copy has its own id, such as `price~1`, and the settings of its column. It does not take the sort or the filter. `duplicate: false` keeps a column out. `grid.copies.add('price')` and `grid.copies.remove(id)` do the same from code. Bind `columnCopies`. With server rows, a copy has no sort and no filter.

### Calculated columns

`calculating` lets the user make a column from an expression, such as `[Price] * [Units]`. The dialog suggests the columns after `[`, and it shows the error of the expression or the value of the first row. The expression has the operators and the functions of the formulas. It has no ranges of cells. A calculated column can read a different calculated column. It sorts, filters, gives totals and goes into exports and into the state. A value shows `#CIRC!` when the columns read each other, and `#NAME?` when a column that it reads is not there.

In code, the expression has the ids of the columns. A literal id that does not exist is a type error:

```ts
grid.calculated.add({ header: 'Total', expression: '[price] * [units]', aggregate: 'sum' });
```

For `calculatedColumns` or `defaultCalculatedColumns`, use `calculatedColumnsFor(columns, list)` from the same module. `readOnly: true` keeps the user from changing a column. The id of a calculated column starts with `calc:`.

### Show values as

`showingValues` changes how a column shows its values. The choices are a part of the total, a part of the parent group, a running total and a rank. There is also a difference from the row above or from the first row. The user picks it in the menu of the column. A column can also have `showAs`, and `false` keeps it out of the menu. Outside of the pivot, the total of the column and the grand total are the same, so there is one choice. The sort, the filter and a copy of cells use the values. An export has what the grid shows. With server rows, the grid only has the rows that it loaded.

```ts
grid.shownValues.set('price', { as: 'difference', from: 'first' });
```

### Change a group

`groupEditing` needs `editing` and `edit` on the column.

- `groupEdit: 'proportional'` or `'equal'`: the user changes the total of a group, and the rows get the new total. The parts keep the decimals of the values, and they add up to the total. A function `({ total, previous, rows, values }) => number[]` gives your own parts. A column with `aggregate: 'avg'` changes the average.
- Give `groupEdit: 'rename'` to a column that makes groups. Then the user can press `F2` on the row of a group. The menu of the cell has the same action. A right click or a long press opens the menu, also on a row as wide as the grid. The rows of the group get the new value.

One change is one step of undo. A row that cannot change keeps its value.

## Find

`finding` marks the text that matches in the cells and counts the matches. It does not remove rows. `grid.finder.search('ada')`, `next()` and `previous()` move between the matches, also to a different page. `F3` or `Ctrl`/`Cmd`+`G` goes to the next match, and with `Shift` to the previous one. It also reads the rows of closed groups and nodes, and a match there opens the way to it. Rows that the grid did not load yet are not read. Bind `findText`.

## Toolbar

`GridToolbar` from `@human-kit/ui/grid/toolbar` shows the actions of the modules of the handle. These are undo, redo, find, the quick filter and clear filters. They are also the groups, the columns, a calculated column, export, print and chart. `items` picks the groups and their order, and it can hold your snippets. A group that needs a module that the handle does not have is a type error. The children of the component go after the groups.

```svelte
<GridToolbar {grid} items={['history', 'find', 'export']}>
	<Button.Root onclick={newOrder}>New order</Button.Root>
</GridToolbar>
```

The toolbar is one row. In a narrow place, the last actions go to a "More actions" menu. On a phone, a search for text takes the place of the quick filter. On a phone, the menus, the filter panels and the filter builder are sheets at the bottom of the screen.

## Look

The parts follow the colors and the font of your page. All of them have one look, because they are made of the components of this library. These CSS variables change the look. Set them on `:root`, because the menus, the dialogs and the sheets are at the end of the page.

| Variable            | Changes                                                               |
| ------------------- | --------------------------------------------------------------------- |
| `--hkg-ink`         | The text, the main button, and the fill of the checks and the toggles |
| `--hkg-paper`       | The background of the fields, the menus and the panels                |
| `--hkg-control`     | The height of a button and of a field with a mouse, `2rem`            |
| `--hkg-touch`       | The height of a button, a field and a menu item with a finger         |
| `--hkg-accent`      | The focus rings and the marks                                         |
| `--hkg-accent-fg`   | The text on a fill with the accent color                              |
| `--hkg-range-color` | The cell ranges and the fill handle                                   |
| `--hkg-radius`      | The corners of the buttons, the fields and the panels                 |

Each rule has no specificity. One class of your CSS changes a part.

| Class                         | Part                                                          |
| ----------------------------- | ------------------------------------------------------------- |
| `hkg-btn`                     | A button. It has `data-primary` or `data-plain`               |
| `hkg-in`, `hkg-select`        | A field and the button of a list                              |
| `hkg-check`, `hkg-switch`     | A checkbox and a switch                                       |
| `hkg-segments`, `hkg-segment` | A group of toggles                                            |
| `hkg-menu`, `hkg-item`        | A menu and its items                                          |
| `hkg-options`, `hkg-option`   | The list of a field and its options                           |
| `hkg-panel`, `hkg-modal`      | A panel near its button, and a dialog                         |
| `hkg-sheet`                   | On a phone, the sheet that has the menu, the panel or the bar |

With forced colors, the parts use the system colors.

## Edit cells

Edits are an optional module. Pass `editing` to the grid, give `edit` to each column that the user can change, and save the changes in `onEdit`. An application that does not import `editing` does not load the module.

```svelte
<script lang="ts">
	import { Grid } from '@human-kit/ui/grid';
	import { applyEdits, editing } from '@human-kit/ui/grid/edit';
	import { orders as first } from './orders.js';
	import { save } from './api.js';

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
		{ accessorKey: 'customer', header: 'Customer', edit: { required: true } },
		{ accessorKey: 'amount', header: 'Amount', edit: { min: 0 } },
		{ accessorKey: 'status', header: 'Status', edit: { options: ['open', 'paid'] } }
	]}
/>
```

`applyEdits(items, edits)` gives a new array with the changes. It reads `items` one time, and a row with no
change stays the same object. It finds a row by the object, then by `row.id`, or by the key that the third
argument gives. It does not look inside the rows of a tree.

The grid never changes `items`. `onEdit` gets `{ row, key, changes }[]` for each save: of one cell, of a row, of a batch, undo and redo. When it returns a promise, the new values show with `aria-busy` until the answer. A rejection takes them back and shows the error. The last save of a cell wins: an old answer does not replace a newer value. `request.isLatest(key, field)`, the second argument, tells your code the same.

### The `edit` option

`true` is sufficient for a text, a number, a bigint, a boolean and a `Date`. A type with a few values, such as `'open' | 'paid'`, needs `options` or `parse`. A computed column cannot be edited.

| Option            | Description                                                                               |
| ----------------- | ----------------------------------------------------------------------------------------- |
| `options`         | The values of a select: each value, or `{ value, label }`.                                |
| `search`          | `true` gives a list with a search field for the `options`.                                |
| `multiple`        | For a field with a list of values: the user takes several of the `options`.               |
| `min`, `max`      | The limits of a number, a bigint or a date.                                               |
| `required`        | The value cannot be empty.                                                                |
| `validate`        | `(value, row)`, or a Standard Schema. A text is the error message. It can be a promise.   |
| `when`            | `(row) => boolean`. `false` makes the cell of this row read-only.                         |
| `parse`, `format` | From the text of the editor to the value, and from the value to the text.                 |
| `multiline`       | A long text. `Shift+Enter` or `Alt+Enter` starts a new line.                              |
| `empty`           | The value of an empty editor, such as `null`.                                             |
| `type`            | `'date'` for a date in a text field. `'custom'` for a value that only your snippet gives. |

The type of each editor comes from the values of the column. Set `type` for a column without values.

### Lists of options

A column with `options` has a select of the browser. With `search: true`, it has a list with a search field
instead, and that list loads when the first editor opens. A field whose value is an array needs
`multiple: true`.

```ts
{ accessorKey: 'city', edit: { options: cities, search: true } },
{ accessorKey: 'tags', edit: { options: ['new', 'paid', 'late'], multiple: true } }
```

`Enter` takes an option. With several values, `Enter` adds or removes an option, `Escape` closes the list,
and then `Enter` saves. A paste reads several values with commas between them.

### Your own editor

The snippet `edit_<id>` is the editor of the column `<id>`. It gets `{ value, set, commit, cancel, error, row }`, with the type of the field.

```svelte
<Grid
	items={orders}
	aria-label="Orders"
	{editing}
	onEdit={(edits) => save(edits)}
	columns={[{ accessorKey: 'amount', edit: true }]}
>
	{#snippet edit_amount({ value, set })}
		<Slider.Root {value} max={1000} aria-label="Amount" onChange={(next) => set(Number(next))}>
			<Slider.Track>
				<Slider.Fill />
				<Slider.Thumb />
			</Slider.Track>
		</Slider.Root>
	{/snippet}
</Grid>
```

A popup of your editor must have `aria-controls` on its trigger. Then the focus can go into the popup, and the editor stays open.

### Keys

| Action                                | In a cell that can be edited              |
| ------------------------------------- | ----------------------------------------- |
| Click, tap                            | Puts the focus on the cell.               |
| `Enter`, `F2`, double click           | Opens the editor. On touch, a double tap. |
| A character                           | Opens the editor with this character.     |
| `Ctrl` or `Cmd` with click or `Enter` | Calls `onRowAction`.                      |
| `Ctrl+Z` or `Cmd+Z`                   | Undo.                                     |
| `Ctrl+Y` or `Cmd+Shift+Z`             | Redo.                                     |

| Key      | In the editor                             |
| -------- | ----------------------------------------- |
| `Enter`  | Saves and goes down. With `Shift`, up.    |
| `Tab`    | Saves and goes right. With `Shift`, left. |
| `Escape` | Cancels.                                  |

- A click on a cell that can be edited never calls `onRowAction`, so a double click only opens the editor. A click on a different cell calls it. When some rows are already selected, or with `selectionBehavior="replace"`, the click also selects the row.
- With `selectionMode="multiple"` and `selectionBehavior="replace"`, `Ctrl` or `Cmd` with click keeps its function: it adds or removes the row.
- In a cell that cannot be edited, `Enter` calls `onRowAction`. `Space` selects the row.
- The editor keeps the alignment, padding and font of the cell, so the text does not move.
- A value that is not valid keeps the editor open, with its message. When the focus goes to a different part, a valid value is saved. A value that is not valid is lost, and the grid says so.
- A scroll keeps the editor and its draft. A sort does not move the row until the edit ends.
- The focus goes back to the cell. In an editable grid, the other cells have `aria-readonly`.
- A cell with a rejected value has a red outline. Its message shows on top of the page while the cell has the focus or the pointer, and `Escape` closes it. Numbers and dates in a message follow `locale`.

### Booleans

A boolean column that can be edited shows a checkbox, with no editor. A click on the box changes the value and saves it. So do `Space` and `Enter` in the cell. `Shift+Space` selects the row. A column with its own snippet, `renderCell` or `format` has no checkbox.

### Rows and batches

With `editMode="row"`, the changes of one row go to `onEdit` together: with `Enter`, or when the focus goes to a different row. `Escape` drops the changes of the row.

With `editMode="batch"`, the changes wait in the grid, marked with `data-changed`. `onStage` gets the list after each change.

```svelte
<Button.Root onclick={() => grid.edit.apply()}>Save</Button.Root>
<Button.Root onclick={() => grid.edit.discard()}>Discard</Button.Root>
<Grid {grid} aria-label="Orders" editMode="batch" {onEdit} {columns} />
```

`grid.edit` also has `start(key, column)`, `commit()`, `cancel()`, `undo()`, `redo()`, `canUndo`, `canRedo` and `changes`. The last three are reactive in Svelte:

```svelte
<Button.Root disabled={!grid.edit.canUndo} onclick={() => grid.edit.undo()}>Undo</Button.Root>
```

The messages are in English and in Spanish, from `locale`. Change them with `editMessages`.

To let an agent change cells, give `edit` to the tools. It follows the `edit` option of each column, and the user must confirm each call.

```ts
agent={{
	name: 'orders',
	edit: { description: 'Change orders.', confirm: (changes) => ask(changes) }
}}
```

## Cell ranges

Cell ranges are an optional module. Pass `ranges` to the grid. The user can then select rectangles of cells and copy them. With `editing` too, the user can paste, cut, fill and empty them. An application that does not import `ranges` does not load the module.

```svelte
<script lang="ts">
	import { defineColumns, Grid, rangesFor } from '@human-kit/ui/grid';
	import { editing } from '@human-kit/ui/grid/edit';
	import { ranges } from '@human-kit/ui/grid/range';
	import { orders } from './orders.js';
	import { save } from './api.js';

	const columns = defineColumns(orders, [
		{ accessorKey: 'customer', header: 'Customer', edit: true },
		{ accessorKey: 'amount', header: 'Amount', edit: { min: 0 } }
	]);
	let selectedRanges = $state.raw(rangesFor(orders, columns));
</script>

<Grid
	items={orders}
	{columns}
	aria-label="Orders"
	{editing}
	{ranges}
	bind:selectedRanges
	onEdit={(edits) => save(edits)}
>
	{#snippet rangeStatus({ count, sum, avg })}
		<p>{count} cells. Sum: {sum}. Average: {avg?.toFixed(2) ?? '-'}.</p>
	{/snippet}
</Grid>
```

A range is `{ anchor, focus }`: the cell where the user started and the cell where the user ended. Each one is `{ key, column }`. A cell with the focus is also a range of one cell.

### Selection

- Drag from a cell to a different one. The grid scrolls when the pointer is at an edge, faster when it is farther.
- `Shift` with click extends the range. `Ctrl` or `Cmd` with click or drag adds a range, and removes it on a second click.
- A click on a header that does not sort selects the column. On a header that sorts, a click sorts, and `Ctrl` or `Cmd` with click selects the column. `Shift` with click selects all the columns up to it.
- On touch, a tap selects a cell. Drag the round handle to change the size of the range.
- The ranges do not include the column of the row checkboxes. Use it, or `Space`, to select rows. On a data cell, `Shift` and `Ctrl` with click select cells, not rows.
- A move of the focus drops the ranges. When the focus comes back to the grid from outside, they stay.
- A sort or a filter that puts different rows at the ends of a range drops the ranges.

### Keys of ranges

Use `Cmd` for `Ctrl` on macOS. In a right-to-left grid, the left and right arrows change places.

| Key                              | Result                                                         |
| -------------------------------- | -------------------------------------------------------------- |
| `Shift` with an arrow            | Extends the range.                                             |
| `Ctrl+Shift` with an arrow       | Extends to the edge of the data.                               |
| `Shift+PageUp`, `Shift+PageDown` | Extends one page.                                              |
| `Shift+Home`, `Shift+End`        | Extends to the first or last column. With `Ctrl`, to a corner. |
| `Ctrl+A`                         | Selects all the cells.                                         |
| `Ctrl+Space`                     | Selects the column.                                            |
| `Escape`                         | Keeps only the cell with the focus.                            |
| `Ctrl+C`, `Ctrl+X`, `Ctrl+V`     | Copy, cut and paste.                                           |
| `Delete`, `Backspace`            | Empties the cells.                                             |
| `Ctrl+D`, `Ctrl+R`               | Copies the first row down, or the first column to the right.   |

### Clipboard

- A copy has the texts that the grid shows, with tabs between columns. `copyOptions={{ values: 'raw', header: true }}` changes it. `escapeFormulas` puts a `'` before a text that a spreadsheet can run.
- A paste in a grid of its own copy gets the values, not the texts.
- A paste accepts a text with tabs, or an HTML table, such as from a spreadsheet. One value goes into each selected cell. A block repeats when the range holds it a whole number of times.
- A paste, a cut or a fill is one call of `onEdit` and one step of undo. The grid checks each cell. It changes only the cells that the user can edit. It says how many cells did not change, and why, and how many did not fit.
- The grid uses the clipboard events of the browser, so it asks for no permission.
- `Delete` and a cut follow the rules of the editor. A column of numbers or dates with no empty value rejects them, unless its `edit` option has `empty`.

### Fill

Drag the square handle down, up, left or right. Numbers and dates with one step continue it: two or more numbers, or dates by day, month or year. One date continues by day. Other values repeat. A double click on the handle fills down to the end of the data in the column beside the range.

### `grid.ranges`

| Member                       | Result                                                                            |
| ---------------------------- | --------------------------------------------------------------------------------- |
| `selected`                   | The ranges. Reactive.                                                             |
| `select(ranges)`             | Selects the ranges. `selectAll()` and `clear()` also change them.                 |
| `summary`                    | `count`, `numbers`, `sum`, `avg`, `min` and `max`. Reactive.                      |
| `read(limit)`                | The selected values of each row, as `{ key, values }`.                            |
| `copy(options)`              | The text of the selected cells.                                                   |
| `paste(text)`                | Puts a text with tabs in the cells. Gives `changed`, `skipped` and `saved`.       |
| `erase()`, `fill(direction)` | Empties the cells, or copies the first row or column, with `'down'` or `'right'`. |

`count` is the number of cells with a value. The grid reads a large selection in parts, so `summary` is `undefined` until it ends.

The cells have `aria-selected`. The grid announces the size of a range and the result of a change, in English or in Spanish from `locale`. Change the texts with `rangeMessages`. Change the color with `--hkg-range-color`.

With `agent`, the tools `<name>_selection` and `<name>_select_cells` let an agent read and set the selection. With `access: 'read'`, only the first one.

## Formulas

Pass the result of `createFormulas` from `@human-kit/ui/grid/formula` to the `formulas` prop. It takes the
options of `createFormulaSheet` from the data engine:

```svelte
<script lang="ts">
	import { Grid, gridFor } from '@human-kit/ui/grid';
	import { applyEdits, editing } from '@human-kit/ui/grid/edit';
	import { createFormulas, FormulaBar } from '@human-kit/ui/grid/formula';

	const formulas = createFormulas(items, {
		formulas: { total: '[price]*[qty]' },
		onFormulaChange: (changes) => save(changes)
	});
	const grid = gridFor(() => items, { formulas, editing });
</script>

<FormulaBar {grid} />
<Grid
	{grid}
	onEdit={(edits) => (items = applyEdits(items, edits))}
	columns={[
		{ accessorKey: 'price', edit: true },
		{ accessorKey: 'qty', edit: true },
		{ accessorKey: 'total', edit: true }
	]}
	aria-label="Order"
/>
```

- One sheet belongs to one grid. The grid must show the items of the sheet.
- A user writes a formula in a cell that has `edit`. Without `editing`, the formulas only show.
- A text that starts with `=` is a formula. A name suggests functions. `[` suggests fields.
- While the editor is open, a click or a drag on cells writes a reference. On touch, a tap does it. So do
  the arrow keys at the end of the text, and <kbd>Shift</kbd> makes a range. Each reference and its cells
  have one color.
- <kbd>F4</kbd> fixes the row of the reference at the caret, or lets it move. `[price#3]` moves with a fill
  or a paste, by the rows that the grid shows. `[price#$3]` does not move. A field name never moves to
  another column.
- A cell with an error shows its code, such as `#DIV/0!`, and tells the reason on focus.
- <kbd>Delete</kbd> removes the formula of a cell. Undo and redo include the formulas.
- A column in `formulas` takes no plain value. A cell in it can have a formula of its own.
- A boolean with a formula shows its box, and a press does not change it.
- Copy and fill move the references. A cut and paste writes the values.
- `FormulaBar` shows the focused cell. There you can write the formula of one cell or of the whole column.
- `onFormulaChange` gets each formula that the user writes or removes. Without `key`, the formula is of
  the whole column. Save them. The next time, give the column formulas to `formulas` and the others to
  `formulas.setFormulas`.
- `grid.formulas` has `get`, `set`, `setColumn`, `edit`, `active`, `sheet` and `download()`, which makes
  an Excel file with the formulas. The export of the grid writes the values.
- The sheet follows the items of the grid.
- Make functions with `formulaFunction`. Pass them in `functions`.
- Formulas need the rows in the browser. They do not work with `serverRows`.
- With `agent`, the tool `<name>_formulas` reads them. With `edit`, `<name>_set_formulas` writes them, and
  the user must confirm each call. `<name>_edit` does not write a cell with a formula.

## Filtering

Pass `filtering`. A grid without it does not download the filters.

```svelte
<script lang="ts">
	import { filterFor, Grid } from '@human-kit/ui/grid';
	import { filtering } from '@human-kit/ui/grid/filter';

	let filter = $state.raw(filterFor(() => orders));
	let search = $state('');
</script>

<input type="search" bind:value={search} aria-label="Search orders" />
<Grid
	items={orders}
	aria-label="Orders"
	{filtering}
	bind:filter
	quickFilter={search}
	filterDisplay="both"
	columns={[
		{ accessorKey: 'client' },
		{ accessorKey: 'total', filter: { operators: ['between', '>', '<'] } },
		{ accessorKey: 'status', filter: 'set' },
		{ accessorKey: 'due' },
		{ accessorKey: 'notes', filter: false }
	]}
/>
```

The model is the one of the [data engine](./data/README.md): conditions `{ field, op, value }` inside `and`,
`or` and `not`. It holds plain data, so you can save it. A wrong operator, field or value type does not compile. The filter of a
column, the filter row and the builder all read and write this one model.

**The filter of a column.** The grid takes its type from the first value of the column: `text`, `number`,
`bigint`, `date`, `boolean` or `set`. The `filter` option of the column changes it:

| `filter`                       | The column                                                              |
| ------------------------------ | ----------------------------------------------------------------------- |
| `false`                        | Has no filter.                                                          |
| `'set'`, `'date'` and the rest | Has a filter of this kind.                                              |
| `{ type, values, operators }`  | Also: the values of the list, and the operators that the user can pick. |

- `text`, `number`, `bigint` and `date` have one or more conditions, joined with "and" or "or". They also
  have a list of values. The list of a date is a tree of years, months and days.
- `set` is a list of values with a search field, a count for each value, "Select all" and a line for the empty
  values. The list only has the lines that show.
  During a search, "Only these results" keeps only what the search shows, and "Add these results" adds it
  to what the filter has.
- `path` makes the list a tree: `filter: { type: 'set', path: (place) => place.split('/') }`.
- A filter that you make by unchecking values also shows values that come later. A filter that you make by
  checking values, or with "Only these results", does not. `newValues: 'show'` or `'hide'` fixes the rule
  for a column.
- `boolean` is a choice.
- A snippet `filter_<id>` is your own filter. It gets `{ id, column, value, set, close }`.

```svelte
{#snippet filter_total({ value, set, close })}
	<Button.Root onclick={() => (set({ op: '>', value: 1000 }), close())}>Large orders</Button.Root>
{/snippet}
```

**Props.**

| Prop             | Default  | Description                                                                                 |
| ---------------- | -------- | ------------------------------------------------------------------------------------------- |
| `filterDisplay`  | `'menu'` | `'menu'`: a button in the header. `'row'`: a field below each title. `'both'`.              |
| `filterApply`    | `'auto'` | `'auto'`: while the user types. `'button'`: with the buttons "Apply" and "Reset".           |
| `filterDebounce` | `200`    | The wait in milliseconds after the last key.                                                |
| `externalFilter` | -        | `(row) => boolean`, a test of the application. After a change of its state, call `refresh`. |
| `manualFilter`   | `false`  | The application filters. The grid only keeps the model and tells you each change.           |
| `filterMessages` | -        | The texts. English and Spanish come with the module, from `locale`.                         |

**What the grid does.** It tests the rows in one pass, before the sort, the groups and the tree. A long pass
gives the page its thread between slices. It says the number of results to screen readers. With no result it
shows a message with a button that removes the filters. The quick text looks in the text of the cells, without
accents or case, and each word must be there. A filter does not remove rows from the selection.

**`grid.filtering`** has `model`, `count`, `active`, `set(model)`, `clear(column?)`, `open(column)`,
`openBuilder(anchor?)`, `refresh()` and `filterable(column)`. The builder edits groups with "and", "or" and
"not", with only the operators of each field.

**Keys.** `Alt+ArrowDown` in a header opens the filter of the column (with `menus`, it opens the menu). In the filter row, `F2` in a header goes to its field. In a field, `ArrowDown` goes to the first row. `Escape` empties the field, and a second `Escape` goes back to the header.

**CSS.** The panels have the classes in [Look](#look). The header buttons are `hkg-fb` and the fields of the
row are `hkg-fr`. A header cell with a filter has `data-filtered`.

With `filterDisplay="row"` or `"both"`, each column has a field under its header. A text column or a number column has a text field. A date column has a button that opens the filter panel, with the date picker of the library.

## Sort by many columns

```svelte
<script lang="ts">
	import { Grid, sortsFor } from '@human-kit/ui/grid';
	import { multiSort } from '@human-kit/ui/grid/sort';

	let sorts = $state.raw(sortsFor(() => orders, [{ column: 'client', direction: 'ascending' }]));
</script>

<Grid
	items={orders}
	aria-label="Orders"
	{columns}
	sorting={multiSort}
	bind:sortDescriptors={sorts}
/>
```

A click or `Enter` on a header sorts by that column only. `Shift+click`, `Shift+Enter` or `Shift+Space` adds the
column as the last key, then turns it, then removes it. With two or more keys, each header shows its number and
says it to screen readers. The single `sortDescriptor` of a grid without `sorting` does not change.
`grid.sorting` has `descriptors`, `set`, `add` and `remove`. With `manualSort`, the application sorts.

## Menus

```svelte
<script lang="ts">
	import { columnOrderFor, columnPinsFor, Grid } from '@human-kit/ui/grid';
	import { menus } from '@human-kit/ui/grid/menu';

	let order = $state.raw(columnOrderFor(() => orders));
	let pins = $state.raw(columnPinsFor(() => orders));
</script>

<Grid
	items={orders}
	aria-label="Orders"
	{columns}
	{menus}
	bind:columnOrder={order}
	bind:columnPins={pins}
	headerMenu={(items) => items.filter((item) => item.id !== 'hide')}
	cellMenu={(items, cell) => [
		...items,
		{ id: 'open', label: 'Open', separator: true, onAction: () => open(cell.row) }
	]}
/>
```

- **The menu of a column** has the sort, the filter, the groups, the pin, "Hide column", the sizes, the column
  chooser and "Reset columns". It only has the items that the grid can do.
- **The menu of a cell** has "Copy", "Copy with headers", "Paste", "Edit" and the items of the groups. "Paste"
  needs `ranges` and `editing`.
- `headerMenu` and `cellMenu` get those items and give the list that shows. An item is
  `{ id, label, onAction, disabled, checked, items, separator, icon }`.
- A right click, `Shift+F10`, the Menu key or a long press opens a menu. A header also has a button, which
  shows on hover, on focus and on a touch screen. `Alt+ArrowDown` in a header opens its menu. When the menu
  closes, the focus goes back to the cell.
- A text field keeps the menu of the browser.

**The column chooser** searches, shows and hides columns, selects all and resets. Drag a column to move it,
also to the list of the left or right pinned columns. With the keyboard, press `Space` on a handle, use the
arrows and press `Space` again. Open it from the menu of a column or with `grid.menus.openChooser()`.

`grid.menus` has `openColumn`, `openChooser`, `order`, `setOrder`, `pin` and `reset`.

## Row groups

Row groups are an optional module. Pass `grouping` and name the columns in `groupBy`, the first level first. A grid without the module does not load its code.

```svelte
<script lang="ts">
	import { Grid, gridFor, groupsFor } from '@human-kit/ui/grid';
	import { grouping, GroupPanel } from '@human-kit/ui/grid/group';
	import { orders } from './orders.js';

	const grid = gridFor(orders, { grouping });
	let groupBy = $state.raw(groupsFor(orders, ['country', 'status']));
</script>

<GroupPanel {grid} />
<Grid
	{grid}
	bind:groupBy
	aria-label="Orders"
	columns={[
		{ accessorKey: 'country' },
		{ accessorKey: 'status' },
		{ accessorKey: 'client' },
		{ accessorKey: 'total', aggregate: 'sum' }
	]}
	groupTotals="bottom"
	grandTotal="bottom"
	stickyGroups
/>
```

A field with simple values can be a level, also without a column. To group by a computed value, give a column an `accessor` and use its `id`.

### Totals

`aggregate` gives a column a value in each group row and in each total row. The names are `sum`, `avg`, `min`, `max`, `count`, `first` and `last`. The type of the field limits the names, so `sum` on a text does not compile. A function `(values, rows) => result` makes a different total. The `format` of the column writes the total, unless the format reads the row. The snippet `aggregate_<id>` is the content of a total cell.

A group counts and totals only the rows that pass the filter.

### Open and closed groups

All groups are open at first. `expanded` and `defaultExpanded` take `true`, `false`, a number of levels, or `{ open, toggled }`. `bind:expanded` needs a variable from `expansionFor`. `grid.expansion` has `expand`, `collapse`, `toggle`, `expandAll`, `collapseAll`, `expandToLevel`, `list`, `aggregate` and `at`. `at` gives a union: check `kind` before you read `row` or `group`.

The expander opens and closes a group. A double click on the group does the same. With `groupDisplay="rows"`, one click is sufficient.

### Group panel

`GroupPanel` shows the levels. The user can drag a column header to it, reorder the levels, and remove them. Without a drag, the menu "Add group" adds a level, `Delete` removes the level with the focus, and the handle reorders it with the keyboard. `groupable: false` keeps a column out of the panel. A column with `aggregate` stays out unless it has `groupable: true`.

### Selection

The checkbox of a group has three states. `groupSelects="filtered"`, the default, selects the rows that pass the filter. `all` selects all the rows of the group. `self` gives the group rows no checkbox.

## Pivot

Pass `pivoting` from `@human-kit/ui/grid/pivot`. The `pivot` model puts values of one field in rows, and
of another field in columns:

```svelte
<script lang="ts">
	import { Grid, gridFor, pivotFor } from '@human-kit/ui/grid';
	import { pivoting, PivotPanel } from '@human-kit/ui/grid/pivot';

	const grid = gridFor(() => orders, { pivoting }, columns);
	let pivot = $state.raw(
		pivotFor(
			() => orders,
			{
				rows: ['country', { field: 'date', by: 'year' }],
				columns: ['status'],
				values: [{ field: 'total', fn: 'sum' }]
			},
			columns
		)
	);
</script>

<PivotPanel {grid} />
<Grid {grid} bind:pivot aria-label="Orders" />
```

- A field that does not exist, or an aggregate that does not fit the type of a field, is a type error.
- The model is plain data. Save it as JSON. `active: false` shows the plain rows and keeps the fields.
  The plain view keeps its sort, filters, selection and scroll.
- A field of dates can be a level by `year`, `quarter`, `month`, `week` or `day`.
- `showAs` shows a value as a part of a total: of all, of the row, of the column or of the parent. It can
  also show a difference, a running total or a rank. `along: 'columns'` calculates it across the columns.
- `filters` removes rows before the pivot. The filters of the grid also apply.
- The headers of groups of columns collapse. The groups of rows open and close. A sort by a generated
  column orders the groups. `totals` and `subtotals` control the total lines and columns.
- A value has the `format` of its source column.
- A double click or <kbd>Enter</kbd> on a value shows its source rows in a dialog. `pivotDrill` gives
  them to your function, or `false` turns this off.
- More than 1000 columns show a message and no grid. `pivotColumnLimit` changes the limit.
- A large calculation runs in parts, and the grid shows a progress bar.
- `grid.pivot` has `set`, `toggle`, `fields`, `busy`, `settled()`, `drill()` and `grid`, which is the grid
  of the pivot, or `undefined` while no pivot shows. With `exporting`, that grid has its own `exports`,
  and `grid.exports` has the plain rows.

`PivotPanel` has a list of fields with a search, and the areas for filters, columns, rows and values.
Drag a field to an area, with a mouse or with a long press. With the keyboard, use the checkbox of a
field, and the menu of each field in an area. The menu moves the field. It also selects the aggregate,
the "show as" and the part of a date. The panel tells each change to a screen reader. With `defer`, the
changes wait for "Apply". The panel can be anywhere in the application: give it the handle of the grid.

With `agent`, the tools `<name>_pivot` and `<name>_set_pivot` let an agent read and set the pivot. With
`access: 'read'`, only the first one.

For a pivot that the server calculates, see "Pivot on the server".

## Charts

Pass `charting` from `@human-kit/ui/grid/chart`. The grid makes a chart from its rows, from the selected
cells, from its groups or from its pivot, with `Chart` of this library. The chart follows the items, the
sort, the filters and the selection.

```svelte
<script lang="ts">
	import { Button } from '@human-kit/ui/button';
	import { Grid, gridFor, chartFor } from '@human-kit/ui/grid';
	import { charting, GridChart } from '@human-kit/ui/grid/chart';
	import { ranges } from '@human-kit/ui/grid/range';

	let { orders } = $props();
	const grid = gridFor(() => orders, { charting, ranges });
	let chart = $state.raw(chartFor(() => orders, { category: 'country', series: ['total'] }));
</script>

<Grid {grid} bind:chart aria-label="Orders" />
<GridChart {grid} />
<Button.Root onclick={() => grid.chart.open()}>Chart in a dialog</Button.Root>
<Button.Root onclick={() => grid.chart.download('png', 'sales.png')}>Image</Button.Root>
```

- The model is a value that JSON can hold:
  - `type`: `bar`, `line`, `area`, `pie`, `donut`, `scatter` or `combo`.
  - `source`: `rows`, `range`, `groups` or `pivot`.
  - `category`, `series`, `lines` and `aggregate` choose the data.
  - `stacked`, `horizontal`, `title`, `legend`, `categoryTitle` and `valueTitle` change the look.
  - `crossFilter` lets a click filter the grid.
- The grid chooses what the model does not give. `'$count'` in `series` counts the rows.
- `GridChart` shows the chart where you put it, with a choice of type, its settings, a data table and the
  download. `settings={false}` leaves the settings out.
- With `ranges` and `menus`, the menu of the cells has "Chart" for two or more selected cells.
- With `crossFilter` and `filtering`, a click on a bar or a slice filters the grid. A second click removes
  the filter.
- A chart shows at most 40 bars, 8 slices, 500 points of a line, 1500 dots and 8 series. It tells below
  the chart when it shows only a part, or groups dates or numbers.
- `grid.chart` has `model`, `set`, `open`, `close`, `isOpen`, `read` (the numbers of the chart), `svg`,
  `png` and `download`. `chartMessages` changes the texts.

## Side bar and status bar

`GridSideBar` has the panels of the grid at one side of it. These are the panels:

- The columns, with `menus`.
- The filters, with `filtering`.
- The groups, with `grouping`.
- The pivot, with `pivoting`.
- The chart, with `charting`.
- Your own panels.
  It shows only the panels of the modules that are on, and it loads each one when it opens.
  `GridStatusBar` shows the number of rows, of filtered rows and of selected rows. For the selected cells,
  it shows the count, the sum, the average, the minimum and the maximum.

```svelte
<script lang="ts">
	import { Grid, gridFor } from '@human-kit/ui/grid';
	import { defineState } from '@human-kit/ui/grid/data';
	import { filtering } from '@human-kit/ui/grid/filter';
	import { menus } from '@human-kit/ui/grid/menu';
	import { GridSideBar } from '@human-kit/ui/grid/side-bar';
	import { GridStatusBar } from '@human-kit/ui/grid/status-bar';

	let { orders, saved } = $props();
	const grid = gridFor(() => orders, { menus, filtering });
	const layout = defineState(['id', 'total']);
	let sideBar = $state.raw(layout.parse(saved).values.sideBar);
</script>

<GridSideBar {grid} bind:value={sideBar} panels={[{ id: 'help', label: 'Help', content: help }]}>
	<Grid {grid} aria-label="Orders" style="height:480px" />
</GridSideBar>
<GridStatusBar {grid} />

{#snippet help()}<p>How to read this table.</p>{/snippet}
```

- Put the grid inside the side bar. When a panel opens, only the width of the grid changes. In a place
  narrower than 560 pixels, the panel covers the grid. On a phone, it is a sheet at the bottom of the screen.
- `value` has the open panel and its width. Put it in `layout.save({ sideBar })` to keep it. Without
  `value`, use `defaultOpen`.
- `tools` chooses the panels of the library and their order. A panel of a module that is not on does not
  compile.
- `side` is `'right'` or `'left'`. A right-to-left page mirrors it, the same as a pinned column.
- A tab opens and closes its panel. In the tabs, use the up and down keys. <kbd>Tab</kbd> goes into the
  panel, and <kbd>Escape</kbd> closes it. The edge of the panel changes its width with a drag, with the
  left and right keys, and with <kbd>Home</kbd> and <kbd>End</kbd>.
- `start` and `end` of `GridStatusBar` are snippets for your content.

## Tree data

Pass `tree` and give the rows in one of these forms.

| Form             | Props                                                             |
| ---------------- | ----------------------------------------------------------------- |
| Rows inside rows | `getChildren={(row) => row.children}`                             |
| A parent id      | `parentKey="parentId"`                                            |
| A path           | `getPath={(row) => row.path}`                                     |
| Lazy rows        | `hasChildren={(row) => row.count > 0}` and `loadChildren={fetch}` |

```svelte
<Grid
	{tree}
	items={folders}
	aria-label="Files"
	getChildren={(folder) => folder.children}
	treeColumn="name"
	columns={[{ accessorKey: 'name' }, { accessorKey: 'size', aggregate: 'sum' }]}
/>
```

`tree` comes from `@human-kit/ui/grid/tree`. A tree has the same `expanded` state and `grid.expansion` as the row groups. A total of a tree row uses the rows without rows inside. A filter keeps the parents of each row that passes. While `loadChildren` runs, a row tells the user. When it fails, the row has a button to try again. `grid.expansion.setChildren(key, undefined)` removes the loaded rows, so that they load again.

## Details of rows

Pass `detail` and write the snippet `rowDetail`. It gets `{ row, key, close }`. The grid measures the height of each detail, and `detailHeight` gives a fixed height.

```svelte
<Grid {detail} items={orders} aria-label="Orders" columns={[{ accessorKey: 'client' }]}>
	{#snippet rowDetail({ row })}
		<OrderLines id={row.id} />
	{/snippet}
</Grid>
```

- `detail` comes from `@human-kit/ui/grid/detail`.
- `hasDetail` tells which rows have a detail.
- `detailKeys` and `defaultDetailKeys` hold the keys of the open details. `bind:detailKeys` needs a variable from `keySet`.
- A detail that goes out of view is destroyed. Keep its data outside the snippet, or set `detailKeepAlive`.
- To load data later, use `{#await}` in the snippet, and keep the promise of each key.
- A `Grid` inside a detail has its own focus, keys and events.
- `Enter` on the detail row moves the focus into its content.

## Keys of groups, trees and details

The grid has the role `treegrid`. These keys add to the keys of the grid. In a right-to-left grid, the two arrows change places.

| Key          | Where                                | Action                                          |
| ------------ | ------------------------------------ | ----------------------------------------------- |
| `ArrowRight` | A row, or the cell with the expander | Opens a closed group, tree row or detail.       |
| `ArrowLeft`  | A row, or the cell with the expander | Closes it. On a closed row, goes to its parent. |
| `Enter`      | A group row                          | Opens or closes the group.                      |
| `Space`      | A group row                          | Selects or clears the rows of the group.        |
| `*`          | A group row, or a row with the focus | Opens all the rows at the same level.           |

`ArrowLeft` goes to the parent only when the row has the focus, not a cell. The texts for screen readers are in English or Spanish, from `locale`. Change them with `hierarchyMessages`.

### Props of groups, trees and details

| Prop                 | Type                                         | Default    | Description                                                        |
| -------------------- | -------------------------------------------- | ---------- | ------------------------------------------------------------------ |
| `groupDisplay`       | `'column' \| 'columns' \| 'rows'`            | `'column'` | One column for the groups, one for each level, or full-width rows. |
| `groupColumn`        | `{ header?, width?, minWidth?, pin? }`       | -          | The column of the groups.                                          |
| `group`              | `Snippet<[GroupCtx]>`                        | -          | The content of the name of a row group.                            |
| `groupSort`          | `'ascending' \| 'descending' \| (a, b) => n` | -          | The order of the groups.                                           |
| `groupTotals`        | `'top' \| 'bottom' \| 'none'`                | `'none'`   | A total row for each open group.                                   |
| `grandTotal`         | `'top' \| 'bottom' \| 'none'`                | `'none'`   | A total row for all the rows.                                      |
| `pinGrandTotal`      | `boolean`                                    | `false`    | Keeps the grand total in view.                                     |
| `stickyGroups`       | `boolean`                                    | `false`    | Keeps the rows of the open groups at the top during a scroll.      |
| `keepGroupedColumns` | `boolean`                                    | `false`    | Keeps the grouped columns visible.                                 |
| `onGroupByChange`    | `(ids) => void`                              | -          | The user changed the levels.                                       |
| `onExpandedChange`   | `(state) => void`                            | -          | The open state changed.                                            |
| `onDetailKeysChange` | `(keys) => void`                             | -          | The open details changed.                                          |

### Edits, ranges, saved state and server markup

- A group row and a total row cannot be edited. After an edit of a grouped field, the row moves to its new group and keeps the focus.
- A copy of a range includes the group rows and the total rows, with their values.
- With section rows, each section has its own groups.
- `defineState` from `@human-kit/ui/grid/data` saves `groups` and `expanded`. It drops a level that has no column. Save the keys of the open details with your own code.
- The server markup has the group rows, the levels and the totals. It does not have the expanders or a pinned grand total.
- After a change of `items`, give a new object for each changed row. The grid then updates only the groups of those rows.

## Events of rows and cells

Each part of the grid has its own prop for events. The keys are the names of the event attributes, such as `onclick` and `oncontextmenu`. A handler gets your data first and the event last. You do not need a DOM node or a data attribute.

| Prop            | The handler gets                                   | Example                                             |
| --------------- | -------------------------------------------------- | --------------------------------------------------- |
| `rowEvents`     | `row`                                              | `onclick: (order) => open(order)`                   |
| `cellEvents`    | `{ row, column, id, value, key, index, selected }` | `ondblclick: ({ row, id }) => edit(row, id)`        |
| `headerEvents`  | `{ column, id, sort }`                             | `oncontextmenu: ({ id }, event) => menu(id, event)` |
| `sectionEvents` | `{ row, key }`                                     | `onclick: ({ key }) => toggle(key)`                 |
| `footerEvents`  | `{ column, id, index }`                            | `onclick: ({ id, index }) => explain(id, index)`    |

```svelte
<Grid
	items={orders}
	aria-label="Orders"
	columns={[{ accessorKey: 'customer' }, { accessorKey: 'amount' }]}
	rowEvents={{
		oncontextmenu: (order, event) => {
			event.preventDefault();
			openMenu(order, event);
		}
	}}
	cellEvents={{ ondblclick: ({ row, id }) => edit(row, id) }}
	headerEvents={{ oncontextmenu: ({ id }) => hide(id) }}
/>
```

- The grid adds one listener for each event name. It adds none to the rows or to the cells.
- The handlers run before the grid does its own work. `event.stopPropagation()` in a handler stops that work. For a click or a key, `event.preventDefault()` stops it too.
- A cell handler runs before the row handler. `event.stopPropagation()` in the first one also stops the second one.
- A handler can remove or move its row. Then the grid does not select or open a different row.
- A section row has no row events and no cell events. A row that did not load has no events.
- A row click also comes from the checkbox and from the controls in the cells. For the main action of a row, use `onRowAction`.
- A click or a double click on a resize handle does not call `headerEvents`.
- Shift+F10 and the menu key call `oncontextmenu` for the part with the focus.
- A grid inside a cell has its own handlers. Its events do not call the handlers of the outer grid.

### Enter and leave

`onpointerenter`, `onpointerleave`, `onmouseenter` and `onmouseleave` work as on an element. Each one runs one time for a row or a cell.

```svelte
<Grid
	items={orders}
	aria-label="Orders"
	columns={[{ accessorKey: 'customer' }]}
	rowEvents={{
		onpointerenter: (order, event) => showCard(order, event.clientX, event.clientY),
		onpointerleave: (order) => hideCard(order)
	}}
/>
```

- A scroll or a sort can put a different row below the pointer. Then the leave gets the row that the enter got.
- The event of an enter or a leave is a copy. It has the position of the pointer, but no `target`.
- `focus` and `blur` are not available. Use `onfocusin` and `onfocusout`.

### Data from outside the events

`grid.locate(target)` takes a node or an event. It gives the part of the grid and its data, or `undefined`. The `part` is `'cell'`, `'row'`, `'section'`, `'header'` or `'footer'`.

```svelte
<script lang="ts">
	import { Button } from '@human-kit/ui/button';
	import { Grid, gridFor } from '@human-kit/ui/grid';
	import { orders } from './orders.js';

	const grid = gridFor(orders);
</script>

<svelte:window
	onkeydown={(event) => {
		const hit = grid.locate(document.activeElement);
		if (event.key === 'Delete' && hit?.part === 'cell') remove(hit.row);
	}}
/>
<Button.Root onclick={() => archive(grid.selectedRows)}>Archive</Button.Root>
<Grid {grid} aria-label="Orders" selectionMode="multiple" columns={[{ accessorKey: 'customer' }]} />
```

| Member                       | Result                                                              |
| ---------------------------- | ------------------------------------------------------------------- |
| `grid.selectedRows`          | The selected rows, in the order of `items`.                         |
| `grid.rowByKey(key)`         | The row with the key, or `undefined`.                               |
| `grid.scrollToRow(key)`      | Scrolls to the row. Returns `false` when the grid does not show it. |
| `grid.focusRow(key, column)` | Puts the focus on the row. Returns the same as `scrollToRow`.       |

## Column moves

```svelte
<script lang="ts">
	import { columnOrderFor, Grid } from '@human-kit/ui/grid';
	import { columnMoving } from '@human-kit/ui/grid/column-move';

	let order = $state.raw(columnOrderFor(() => orders));
</script>

<Grid
	items={orders}
	aria-label="Orders"
	{columnMoving}
	bind:columnOrder={order}
	columns={[
		{ accessorKey: 'id', movable: false },
		{ accessorKey: 'client' },
		{ accessorKey: 'total' }
	]}
/>
```

- The user drags a header with a mouse or a pen, or after a long press with a finger. A line shows
  where the column goes. The grid scrolls at the sides.
- A drag to a pinned area pins the column.
- `Ctrl`/`Cmd`+`Shift`+`ArrowLeft` and `ArrowRight` on a header move the column. The grid says the new
  position to a screen reader.
- In a grid with `menus`, the menu of a column has `Move left` and `Move right`. They are the way to
  move a column without a drag.
- `movable: false` keeps a column in its place.
- `columnMovingWith({ messages })` gives your own texts.

## Header groups

```svelte
<Grid
	items={orders}
	aria-label="Orders"
	{headerGroups}
	columnGroups={[
		{ id: 'money', header: 'Money', columns: ['total', { column: 'due', show: 'open' }] }
	]}
	columns={[{ accessorKey: 'client' }, { accessorKey: 'total' }, { accessorKey: 'due' }]}
/>
```

`headerGroups` comes from `@human-kit/ui/grid/header-groups`. A group can hold other groups. The
columns of a group stay together. A column id that does not exist does not compile.

- A child with `show: 'open'` shows only while its group is open. A child with `show: 'closed'` shows
  only while the group is collapsed. A group with such a child can collapse.
- `collapsedColumnGroups` has the ids of the collapsed groups. You can bind it. Use
  `collapsedColumnGroupsFor(groups)` as its first value. The ids have their types from
  `columnGroups`: an id that does not exist does not compile.
- `columnGroupsFor(() => items, columns, groups)` gives the types to groups outside the markup.
- The title of a wide group stays in view during a horizontal scroll.
- A drag of a title moves all the group. A column of a group moves only in its group.
- The edge of a title changes the width of all its resizable columns.
- Keys: `ArrowUp` goes from a header to its group. The arrows go between groups. `Enter` or `Space`
  collapses a group. `Shift`+arrows change its width. `Ctrl`/`Cmd`+`Shift`+arrows move it, in a grid
  with `columnMoving`.

## Pinned rows

Pass `rowPinning` from `@human-kit/ui/grid/pin-rows` with `pinnedTopRows` and `pinnedBottomRows`.
These rows have the type of the items. They do not scroll, and the sort, the filter, the selection
and the edits do not apply to them. The `cell_<id>` snippets apply. The arrows move the focus into
them and out of them.

## Row numbers

`rowNumbers()` from `@human-kit/ui/grid/row-numbers` is a column with the position of each row. Put it
first in `columns`. It stays at the side; with `pin: false`, it scrolls with the others.

## Cells over more rows

Pass `rowSpanning` from `@human-kit/ui/grid/row-span`, and give `rowSpan` to a column.

```svelte
columns={[
	{ accessorKey: 'country', rowSpan: true },
	{ accessorKey: 'city', rowSpan: (row, previous) => row.city === previous.city }
]}
```

- With `true`, the rows next to each other with the same value have one cell.
- `ArrowDown` on such a cell goes past all its rows.
- `rowSpan` does not work with `rowHeight="auto"`.
- A row that covers all the columns is a section row: see Section rows.

## Pages

```svelte
<script lang="ts">
	import { Grid, gridFor } from '@human-kit/ui/grid';
	import { GridPagination, pagination } from '@human-kit/ui/grid/pagination';

	const grid = gridFor(() => orders, { pagination });
</script>

<Grid {grid} pageSize={50} aria-label="Orders" {columns} />
<GridPagination {grid} pageSizes={[25, 50, 100, 'auto']} />
```

- The first page is 1. `pageSize="auto"` fits the rows to the height of the grid.
- A new filter, sort or group goes to the first page.
- The search of the grid goes to the page of the row that it finds.
- The row of a group is one of the rows of its page.
- For pages from a server, give `totalRows`. Then `items` is the current page. Load it in
  `onPageChange`.
- `GridPagination` is built on `Pagination` and `Select` of the library. `grid.pagination` has the state for
  your own controls. With server rows and no known total, `grid.pagination.totalKnown` is `false`: the
  controls show a range such as "1–50" and no button for the last page.
- `bind:page` keeps the page in a variable of the application.

## Server rows

`serverRows` from `@human-kit/ui/grid/server` makes the `items` of a grid from a server. The sort of one
or more columns, the filters, the quick filter, the groups, the totals and the page go to one
`load(request)`. You write that function, and the grid does the rest.

```svelte
<script lang="ts">
	import { Grid } from '@human-kit/ui/grid';
	import { filtering } from '@human-kit/ui/grid/filter';
	import { serverRows } from '@human-kit/ui/grid/server';
	import { parseOrder, fetchOrders, saveOrder } from './orders.js';

	const orders = serverRows({
		row: parseOrder,
		load: (request, signal) => fetchOrders(request, signal)
	});
</script>

<Grid
	items={orders}
	aria-label="Orders"
	style="height: 480px"
	{filtering}
	columns={[
		{ accessorKey: 'client', header: 'Client', sortable: true },
		{ accessorKey: 'total', header: 'Total', sortable: true, aggregate: 'sum' }
	]}
/>
```

- `row` makes a row from each value of the server. It is a function or a Standard Schema. It gives the
  type of the rows, of the columns and of the request. Without it, `load` gives the type of the rows, and
  the fields of the request are texts.
- The filter of a request is also a filter of the rows: `createFilter(rows, request.filter)` runs it in a server
  written in TypeScript.
- Give the grid a height, or use `pagination`. A grid as tall as its rows asks for all of them.
- The columns need `accessorKey`: the request uses the field names.
- Do not pass `grouping`, `tree`, `detail` or `isSection`. The source groups the rows on the server.

### The request and the response

The request has `start`, `end`, `filter`, `sort`, `groupBy`, `groupPath`, `aggregates` and `pivot`.
JSON can hold it, so you can send it as it is. The response is one of these:

- `{ rows, total?, aggregates? }`: the rows from `start` to `end`. Without `total`, a short block is the
  last one.
- `{ groups, total? }`: for a request with fewer values in `groupPath` than in `groupBy`. A group is
  `{ value, count?, values? }`. `values` has the totals of the group, one for each field of `aggregates`.

`signal` aborts a request that the grid does not need any more. An answer of an old query never shows.

### While rows load

Rows that did not load show bars with the size of the text, so nothing moves when they arrive. After a
jump of the scroll, the source asks only for the rows that stay on the screen. A block that fails shows a
row with a **Retry** button (`Enter` on the row). The source tries each block four times before that.

### Groups

Use `bind:groupBy` as with client groups, and `GroupPanel` and the menus work too. Each group loads its
rows when it opens. A handle of server rows, `gridFor(orders)`, has `grid.expansion` and
`grid.transactions` with no module. `ArrowRight` and `ArrowLeft` open and close a group, and `grid.expansion` has
`expandAll`, `collapseAll` and `toggle`. `expandAll` opens the groups that loaded, and the ones that load
later. Group rows cannot be selected.

### Selection

The selection is by key. The checkbox of the header selects all the rows of the query, also the ones that
did not load. `orders.selection` is a value that you can send to the server:

```ts
orders.selection; // { mode: 'include', keys: [3, 8] } or { mode: 'exclude', keys: [5] }
orders.query; // the filter, the sort and the groups of the rows in the grid
```

`'exclude'` means all the rows of the query except these keys. A new filter ends an `'exclude'`
selection, because "all" would mean different rows. A `Shift` range selects only the rows that loaded.

With server rows, read the selection from the source and not from `selectedKeys`, which has only loaded
rows. `onSelectionChange` of the grid runs for a change of the user, not when rows arrive.

### Filters

The filter of each column goes to the request. A filter of type `set` needs `filter.values`, because the
grid cannot list the values of rows that did not load. For the same reason, its list shows no counts.

When a refresh fails, the old rows stay, and one message with a new try shows below the grid. A block that
never loaded shows its error in the place of its rows.

### Pivot on the server

`pivot` names the fields that go across. The response gives the columns that it made in
`pivotColumns`, and the rows, the groups and `aggregates` have their values under those names:

```ts
const sales = serverRows({ row: parseSale, load, pivot: ['year'] });
// load → { groups: [{ value: 'Chile', values: { '2024|total': 90, '2025|total': 120 } }],
//          pivotColumns: ['2024|total', '2025|total'] }
sales.setPivot(['country', 'year']);
```

The grid shows one column for each name, in place of the columns with `aggregate` and of the pivot
fields. The last part of a name is the field of the value: its column gives the format, the align and the
aggregate. Use `pivotColumn` to read names with another shape. With `headerGroups`, the other parts
become titles above the columns. A sort by a generated column sends its name as the `field`. The columns
stay while the response of a new sort or filter comes.

For a pivot of rows that the browser has, use `pivoting` from `@human-kit/ui/grid/pivot`.

### Changes

```ts
await saveOrder(changed);
orders.apply({ update: [changed] }); // no request
orders.refresh(); // loads again: the scroll, the focus, the selection and the open groups stay
```

- With `editing`, call `orders.apply` in `onEdit` after the save. Without it, the cell shows the old value.
- `orders.apply` takes `add`, `update` and `remove`. `add` and `remove` move rows, so the later blocks
  load again. It returns the keys that no loaded block has.
- For a push of changes, `grid.transactions.push` does the same, one time for each frame.
- A server that pushes only the changes of the rows in view needs their positions: the prop `onRangeChange`
  gives them. Ignore the keys that `orders.apply` returns in `missing`. Those rows load again when they come
  into view.
- `orders.fetchAll()` gives all the rows of the query without groups, for example for an export.
- `orders.total`, `orders.loading` and `orders.aggregates` are reactive, for example for a `footer`.

`serverRows` also takes `getKey`, `blockSize`, `maxBlocks`, `total`, `retries`, `retryDelay`, `onError`,
`selection`, `onSelectionChange`, `pivot` and `pivotColumn`. One source belongs to one grid. Use `{#key}` to change it.
`isRowDisabled` and `disabledKeys` read all the positions again when rows arrive, so they cost more with
many rows.

## Export

`exporting` from `@human-kit/ui/grid/export` adds `grid.exports`, and an **Export** item to the menus of a
grid with `menus`.

```svelte
<script lang="ts">
	import { Button } from '@human-kit/ui/button';
	import { Grid, gridFor } from '@human-kit/ui/grid';
	import { exporting } from '@human-kit/ui/grid/export';

	const orders = [{ id: 1, client: 'Ada', total: 10 }];
	const grid = gridFor(orders, { exporting });
</script>

<Button.Root onclick={() => grid.exports.xlsx()}>Excel</Button.Root>
<Grid {grid} aria-label="Orders" />
```

`csv`, `xlsx` and `pdf` download a file and give it as a `Blob`. They give `null` when the user cancels.
The code that writes the files loads with the first export.

The file has what the grid shows:

- The visible columns, in their order and with their widths, and the header groups.
- The sort, the filters and all the pages.
- The groups with their totals, the pinned rows and the footer.
- The formats, the alignment, and the cells of `rowSpan` as merged cells.

A closed group has its line and no rows. A column with a snippet gives the text of its `format`, or the
text of its value.

In Excel, numbers stay numbers and dates stay dates, with a format that looks like the one of the column.
When the grid cannot read the format from the texts, the cell has the text. A text is never a formula.

| Option                    |                                                                                  |
| ------------------------- | -------------------------------------------------------------------------------- |
| `fileName`                | Without it, the label of the grid.                                               |
| `data`                    | `'raw'` gives all the rows and columns without sort, filter, groups and formats. |
| `rows`                    | `'selected'` or `'range'`: the selected rows, or the selected cells.             |
| `columns`                 | Only these columns, in this order.                                               |
| `title`                   | A line above the headers.                                                        |
| `cell`, `header`, `style` | Change a value, a header or the style of a cell.                                 |
| `download`                | `false` only gives the file.                                                     |
| `signal`, `onProgress`    | Cancel the export and follow it.                                                 |
| `progress`                | `false` leaves out the panel that shows for a long export.                       |

CSV also has `separator`, `values`, `dates`, `bom` and `escapeFormulas`. PDF has `pageSize`,
`orientation`, `tagged`, `font` and `fallbackFonts`. Pass a font from `pdfFont` for text that is not in the
Latin alphabet. `tagged: false` leaves out the structure for screen readers.

A CSV follows the `locale` of the grid, so that a spreadsheet and `GridImport` read it back:

- The separator is `;` when the locale writes a decimal comma, and `,` in the other locales.
- A number has only its digits and the decimal mark of the locale. `$ 2.919,50` is written as `2919,5`.
- A date is the short date of the locale. With `dates: 'iso'`, it is `2024-03-09`.
- `values: 'shown'` writes the texts of the grid, with symbols and separators of thousands.

A footer line and a total line are also lines of the CSV.

```ts
await grid.exports.xlsx({
	cell: (cell) => {
		if (cell.id === 'total' && cell.kind === 'row') return Math.round(cell.value);
	},
	// Each sheet takes the options above and adds its own.
	sheets: [{ name: 'All' }, { name: 'Selected', rows: 'selected' }]
});
```

`sheets` also takes a sheet from `xlsxSheet` of `@human-kit/ui/grid/data`, for other rows. The prop
`exportOptions` sets the options of each export, also the ones of the menu.

With server rows, the export asks the server for all the rows of the query, without groups. Without server
rows and with `totalRows`, it has only the rows of the current page.

### More in an Excel file

These options are off until you give them. They work on `xlsx` and on each of its `sheets`.

```ts
await grid.exports.xlsx({
	// Formulas of cells and calculated columns stay formulas.
	formulas: true,
	// The cell notes become notes of Excel. A function gives your own note for a cell.
	notes: true,
	page: { size: 'a4', orientation: 'landscape', fitToWidth: true, repeatHeaders: true },
	// The user can change only the quantities.
	protect: { password: 'orders', editable: ['qty'] },
	cell: (cell) => {
		// A link, and a picture from its bytes.
		if (cell.id === 'client' && cell.kind === 'row')
			return { link: `https://example.com/clients/${cell.row.id}`, text: cell.row.client };
		if (cell.id === 'logo' && cell.kind === 'row') return { image: cell.row.logo, height: 24 };
	}
});
```

- `formulas`: a formula that reads a column which is not in the sheet stays a value. Group and total lines
  stay values.
- `page`: the paper `size`, the `orientation`, `fitToWidth`, `margins` in inches, `gridLines`, `center`, the
  `header` and the `footer` of each page, and `repeatHeaders`.
- `protect`: the filter, the sort and the width of the columns stay free. The protection stops mistakes of the user.
  It is not a security control, and a program can remove it.
- `{ link, text }` accepts only `http`, `https`, `mailto` and `tel`.
- `{ image }` is a PNG, a JPEG or a GIF. The line gets the height of the picture. A CSV and a PDF have its
  `text`.

A sheet of `xlsxSheet` has the same parts: `page`, `protect`, a `note` on a cell of `top`, `bottom` or
`lines`, and the cell style `unlocked`.

## Import

`GridImport` from `@human-kit/ui/grid/import` is a button that opens a dialog. The user gives a file
(`.xlsx`, `.csv` or `.tsv`), drops it, or pastes cells. Then the user chooses the column of the file for
each field, looks at the rows with their problems, and imports the correct ones.

```svelte
<script lang="ts">
	import { defineColumns, Grid } from '@human-kit/ui/grid';
	import { GridImport } from '@human-kit/ui/grid/import';

	let orders = $state.raw([{ id: 1, client: 'Ada', total: 10 }]);
	const columns = defineColumns(
		[{ id: 0, client: '', total: 0 }],
		[
			{ accessorKey: 'client', header: 'Client' },
			{ accessorKey: 'total', header: 'Total' }
		]
	);
</script>

<GridImport
	items={orders}
	{columns}
	required={['client']}
	onImport={({ rows }) => {
		// `client` is a string. `total` is `number | undefined`.
		orders = [
			...orders,
			...rows.map((row, i) => ({ id: orders.length + i + 1, total: 0, ...row }))
		];
	}}
/>
<Grid items={orders} {columns} aria-label="Orders" />
```

Each column with an `accessorKey` is a field. The import finds its column in the file by the `header`, the
name of the field or one of the `importNames` of the column:

```ts
{ accessorKey: 'total', header: 'Total', importNames: ['Amount', 'Sum due'] }
```

The titles can leave one field and one column of the file. When the values are of the type of the field,
the import proposes that pair and marks it for a check. The dialog names the columns of the file that it
does not import, and gives each one a field in one step. Only a line without any content is not a row.

The current rows give the type of each field. The `edit` option of a column gives the checks of its
values: `type`, `options`, `parse`, `min`, `max`, `required`, `empty` and `validate`. Numbers and dates
follow `locale`: with `es-AR`, `1.234,50` is a number and `5/4/2024` is the 5th of April. Without
`locale`, the component follows `LocaleProvider`.

`onImport` gets `rows`, `errors` (line, field, text and message of each wrong cell) and `fileName`. A row
with a wrong cell is not in `rows`. With a promise, the dialog waits for it. A rejection keeps the dialog
open and shows its message.

| Prop                 |                                                                                   |
| -------------------- | --------------------------------------------------------------------------------- |
| `required`           | Fields that each row must have.                                                   |
| `locale`, `timeZone` | The language of the texts, numbers and dates. The default zone is `'local'`.      |
| `limits`             | `{ bytes, rows, columns }`. The defaults are 50 MB, 200,000 rows and 500 columns. |
| `messages`           | Your texts. `importEn` and `importEs` have the defaults.                          |
| `open`, `trigger`    | `bind:open`, and `trigger={false}` for no button.                                 |
| `importer`           | The handle of `importerFor()`, to start an import from your code.                 |
| `children`           | The content of the button.                                                        |

To start with a file from your own drop area, call `start`:

```svelte
<script lang="ts">
	import { importerFor } from '@human-kit/ui/grid/import';

	const importer = importerFor();
</script>

<GridImport {importer} trigger={false} items={orders} {columns} {onImport} />
<Dropzone onFilesPicked={(files) => importer.start(files[0])}>Drop orders</Dropzone>
```

The file is not safe input. The limits stop files that are too large, a text from the file never becomes
HTML, and the reader does not run formulas. A formula cell gives the value that the file has for it. A
large file is read in small parts, so the page stays usable.

## Row dragging

`rowDragging` moves rows. Add the column of handles with `rowDragHandle()`.

```svelte
<script lang="ts">
	import { Grid } from '@human-kit/ui/grid';
	import { rowDragging, rowDragHandle } from '@human-kit/ui/grid/row-drag';

	let tasks = $state.raw([{ id: 1, name: 'Ada' }]);
</script>

<Grid
	bind:items={tasks}
	{rowDragging}
	columns={[rowDragHandle(), { accessorKey: 'name' }]}
	aria-label="Tasks"
/>
```

- A drag of a handle moves its row. When the row is selected, all the selected rows move.
- Without a drag: press a handle, then press the new place.
- Keyboard: `Enter` or `Space` on a handle picks the row up. `ArrowUp` and `ArrowDown` select the
  place, `Tab` selects the next list or drop area, `Enter` drops and `Escape` cancels. In a tree,
  `ArrowRight` puts the row inside. `Alt`+`ArrowUp` and `Alt`+`ArrowDown` move by one row.
- Without `onRowMove`, the grid writes the new list to `items`. With `onRowMove`, the grid changes
  nothing: `move` has `rows`, `target`, `position`, `changes` and the new `items`.
- In groups, and in a tree with `parentKey`, the moved rows get the new values of those fields. With
  `getChildren`, use `onRowMove`: the grid does not change the nested lists.
- A sorted grid does not move rows.
- For rows between grids and drop areas, make a group. It has the type of the rows.

```svelte
<script lang="ts">
	const board = rowDragGroup(() => tasks);
</script>

<Grid rowDragging={rowDraggingWith({ group: board })} ... />
<div {@attach board.zone({ label: 'Trash', drop: (rows) => remove(rows) })}>Trash</div>
```

- The library components `Sortable` and `Kanban` need one component for each item of a list. A grid
  uses its row elements again for other rows, so it has its own drag.

## Columns from the data

Without `columns`, the grid makes one column for each field with a text, a number, a boolean or a
date. Columns of text share the width that is free. To change or remove some columns, use `autoColumns`.
The names of the fields are checked.

```svelte
<Grid {items} aria-label="Orders" />
<Grid
	{items}
	columns={autoColumns(() => items, { total: { header: 'Sum' }, note: false })}
	aria-label="Orders"
/>
```

For a calculated column, give a column an `id` and an `accessor`.

## Saved state

`defineState` from `@human-kit/ui/grid/data` turns the state of a grid into JSON and back. Give the
header groups in `columnGroups`, to drop ids that no group has.

```ts
const layout = defineState(columns, { columnGroups });
const text = JSON.stringify(
	layout.save({ order, widths, hidden, pinned, collapsedColumnGroups, pageSize })
);
const { values } = layout.parse(text);
```

Then put each value in the variable that the grid has in `bind:`: `columnOrder`, `columnWidths`,
`hiddenColumns`, `columnPins`, `collapsedColumnGroups`, `pageSize`, `sortDescriptor`, `filter`,
`groupBy` and `expanded`.

## Changed cells

`cellFlash` from `@human-kit/ui/grid/flash` marks the cells whose values change. With `flash: 'arrow'`,
a number gets an arrow up or down. `flash: false` leaves a column out. With reduced motion, the mark
does not fade.

## Transactions

`transactions` from `@human-kit/ui/grid/transactions` takes many changes in each second.

```svelte
<script lang="ts">
	const grid = gridFor(() => prices, { transactions, cellFlash });
	socket.onmessage = (event) => {
		if (grid.mounted) grid.transactions.push({ update: JSON.parse(event.data) });
	};
</script>

<Grid {grid} aria-label="Prices" />
```

- The changes wait for the next frame. Then the grid writes only the rows on the screen.
- The keys of the rows tell which rows change: `getKey`, or the field `id`.
- The grid does not change `items`. `grid.transactions.rows()` gives the rows with the changes. New
  `items` replace them.
- An update does not sort or filter again. For that, use `transactionsWith({ resort: true })`.
- `add`, `remove`, groups and `parentKey` make the grid read all the rows again, one time in a frame.

## Tooltips and notes

`cellTooltips` from `@human-kit/ui/grid/tooltip` shows the full text of a cell that is cut. A column can
give its own text with `tooltip: (row) => ...`, and the grid can use the snippet `cellTooltip`, which
gets `{ row, column, value }`.

```svelte
<Grid {items} {columns} tooltips={cellTooltips} aria-label="People" />
```

`cellNotes` from `@human-kit/ui/grid/notes` gives notes to cells. A cell with a note has a mark in its
corner. `Shift`+`F2` or a press on the mark opens the editor. With `menus`, the menu of a cell has
"Add note" or "Edit note", so a finger can also write one. `grid.notes.edit(row, column)` opens the
editor from your own controls.

```svelte
<script lang="ts">
	let notes = $state.raw(cellNotesFor(() => people));
</script>

<Grid items={people} notes={cellNotes} bind:cellNotes={notes} aria-label="People" />
```

## Load and errors

`overlays` from `@human-kit/ui/grid/overlays` shows the state of a load:

- Skeleton rows while `loading` is true and there are no rows.
- A bar while rows load again.
- `loadError`, with a button for `onRetry`.

```svelte
<Grid {items} {overlays} {loading} loadError={failed} onRetry={load} aria-label="Orders" />
```

## Aligned grids

Grids with the same group scroll and resize together.

```svelte
<script lang="ts">
	const together = gridAlignment();
</script>

<Grid aligned={together} ... />
<Grid aligned={together} ... />
```

## Printing

`printing` from `@human-kit/ui/grid/print` prints a table with all the rows of the view, also the ones
of other pages, with the header on each sheet. `grid.print()` starts it, and the print of the browser
uses it too. In groups, it prints the open ones. The table has the texts of the cells, not your
snippets.

## Sparklines

`@human-kit/ui/chart/sparkline` draws a series of numbers as a small chart. `<Sparkline>` is a component, for
example in a `cell_<id>` snippet. For thousands of cells, give a renderer with no component as the `cell` of
a column. It reuses its nodes while the grid scrolls.

```svelte
<script lang="ts">
	import { sparklineCell, sparklineCellFor } from '@human-kit/ui/chart/sparkline';
</script>

<Grid
	items={products}
	aria-label="Products"
	columns={[
		{ accessorKey: 'sales', cell: sparklineCell({ type: 'column' }) },
		{ id: 'price', cell: sparklineCellFor(products, 'history', { y: 'close' }) }
	]}
/>
```

`sparklineCellFor` reads a field of the row and checks its name and the fields of its points. A snippet
`cell_<id>`, `renderCell` or `cellComponent` of the same column wins over `cell`. See the README of
[the module](../chart/sparkline/README.md) for the options.

## Agents

An agent reads and changes the grid with tools. With `agent`, the grid gives them to WebMCP:

```svelte
<Grid
	{grid}
	aria-label="Orders"
	agent={{ name: 'orders', description: 'The orders of the shop' }}
/>
```

To give them to a model yourself, take them from `gridTools` after the grid mounts. Each tool has a
`name`, a `description`, an `inputSchema` (JSON Schema) and `execute`:

```ts
import { gridTools } from '@human-kit/ui/grid/agent';

const tools = gridTools(grid, { name: 'orders' });
// Give `tools` to your model. Then run each call that it asks for.
for (const call of await askModel(tools))
	for (const tool of tools.filter((t) => t.name === call.name)) await tool.execute(call.input);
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
- A column with `agent: false` is not in any tool. No tool reads it, filters by it, puts it in a chart, a
  pivot or a file, or writes a formula that reads it. A filter or a pivot of the user that has the column
  keeps it, and the tools do not show it.
- The pivot and the filters of a tool use only the fields that a column has.

## Differences from Table

- A hidden column is not in the DOM. In `Table` it stays there with `aria-hidden`.
- A pinned column is always at its edge, also before the user scrolls.
- The row with the focus stays in the DOM while the user scrolls away from it.
- Only the sort button of the current header cell is in the tab order.
- The grid scrolls inside itself. Do not put it in a different scroll container.
- Do not keep state inside a cell snippet. A cell shows a different row after a scroll.
- Rows and pinned cells need an opaque background. Set it with `--hkg-bg`.

## For contributors

Build controls on the components of the library, such as `Button`, `Input`, `SearchField`,
`Checkbox` and `Progress`. Do this in each panel, also in a new one. Do not make a second version of a
component that the library has.

Do not give a module its own look. `parts/look.svelte` has the one look, and the other files of `parts` are
the library components with its classes:

- `choice.svelte`, `check.svelte`, `toggle.svelte`, `segments.svelte` and `search.svelte` are the fields.
- `sheet.svelte` is a panel near its button, and a sheet at the bottom of a phone.
- `modal.svelte` is a dialog.

`grid-parts.test.ts` fails when a module uses a component without a class of the one look.

The controls that the grid core and its modules make with `createElement` are native elements:

- The sort button, the menu button, the filter button and the fields of the filter row.
- The buttons that open and close header groups, trees, details and server groups.
- "Try again" for server rows and "Clear filters" in the row without results.

The grid makes and recycles many of these elements while it scrolls. A component for each cell costs
too much there. The cell editors are also native. Only one is open, but the edit module has no
components. For an editor made of components, use the `edit_<id>` snippet.
