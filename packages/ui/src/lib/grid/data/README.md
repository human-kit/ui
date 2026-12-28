# Grid data engine

Plain TypeScript without the DOM. It filters, sorts, groups, aggregates and exports the rows of a grid.
Each module works alone, and a bundle has only the modules that the application uses.

The types come from the items. A wrong field, operator or aggregate does not compile.

Import it from `@human-kit/ui/grid/data`.

## Modules

| Module        | What it does                                                             |
| ------------- | ------------------------------------------------------------------------ |
| `computed`    | Columns whose value a function makes. All the other modules take them.   |
| `filter`      | A filter that JSON can hold, and the function that tests a row with it.  |
| `sort`        | A stable sort by several fields. It gives row indexes.                   |
| `aggregate`   | Sums and other values of each group, with fast changes of rows.          |
| `group`       | Row groups as a flat list for a virtual list.                            |
| `tree`        | The same flat list from paths, nested rows or parent ids.                |
| `pivot`       | Row groups by pivot fields, with generated columns.                      |
| `edit`        | Drafts, checks, batches of cells, pending values and undo.               |
| `range`       | Ranges of cells: selection, copy, fill series and status values.         |
| `delimited`   | Clipboard text with tabs, and CSV files.                                 |
| `xlsx`        | Files for spreadsheets, as bytes, a `Blob` or a stream.                  |
| `pdf`         | PDF files with tables, as bytes, a `Blob` or a stream.                   |
| `history`     | Undo and redo.                                                           |
| `changes`     | Adds, updates and removes rows by key, without a change to the input.    |
| `transaction` | Takes such a change into a grouping and its aggregates.                  |
| `formula`     | Formulas in cells, with a new calculation of only the cells that depend. |
| `xlsx-read`   | Reads files of spreadsheets that nobody checked.                         |
| `server`      | Rows that a server has, in blocks, with a cache.                         |
| `show-as`     | A value as a part of a total, a difference, a running total or a rank.   |
| `state`       | The columns, sort, filter and groups as JSON.                            |

## Example

```ts
const computed = defineComputed(items, [{ id: 'net', accessor: (row) => row.total * 0.79 }]);
const predicate = createFilter(items, { field: 'net', op: '>', value: 5 }, { computed });
const filtered = filterIndexes(items, predicate);
const indexes = sortRows(items, [{ field: 'name' }], { indexes: filtered });
const grouping = groupRows(items, ['country'], { indexes });
const totals = aggregate(grouping, items, { net: 'sum' }, { computed });
const list = grouping.flatten({ totals: 'bottom' });

// Rows come and go without a new grouping.
const change = applyChanges(items, { add: [row], remove: [7] });
applyToGrouping(grouping, change);
applyToAggregates(totals, change);
```

## Computed columns

Make them with `defineComputed`, and give the variable to each function. TypeScript cannot type `row`
when you write the list inside the call that uses it.

## Edits

```ts
const editor = createEditor(items, {
	columns: { total: { min: 0 }, name: { validate: (name) => name !== '' || 'Give a name' } },
	onEdit: (edits) => save(edits)
});
const draft = editor.begin(0, 'total');
draft?.input('12.5');
await draft?.commit();
```

- The editor never changes the items. `onEdit` gets each change, also from undo and redo.
- Give the new list to `setItems` after each change.
- A type with a few values, such as `'open' | 'paid'`, needs `options` or `parse`.
- A date in a text field needs `type: 'date'` when the type of the field says it.
- The type of each column comes from its first value. Set `type` for a column without values.
- An empty editor gives `''` for a text. For other types it gives `null` or `undefined` only when the
  editor saw that value in the column. Set `empty` to make that sure.

## Formulas

```ts
const sheet = createFormulaSheet(items, { formulas: { total: '[price]*[qty]' } });
sheet.setFormula(1, 'price', '=SUM([price#2]:[price#5])');
sheet.apply(applyChanges(items, { update: [row] }));
const value = sheet.value(1, 'total');
const computed = defineComputed(items, [{ id: 'net', accessor: sheet.numberAccessor('total') }]);
```

- `[price]` is the field of the same row. `[price#3]` is the row with the key 3. `[price#*]` is all
  rows. A formula of one cell can also use references such as `B2`.
- Call `apply` with each change of the rows.
- A range goes by the order of the items, not by the order of the view.
- `[price#$3]` is a fixed row: `copy` does not move it. `copy` moves the other references to rows by the
  view that you give.
- `setItems` takes the new rows and finds the changes by their keys. `check` tells why a formula is not
  correct, and `kind` tells if a cell has its own formula or the one of its column.
- A formula that reads itself gives `#CIRC!`. This is also true in a part of `IF` that does not run.
- A formula in `formulas` with a field that does not exist is a type error.
- Make functions of the application with `formulaFunction`. It gets the types of the arguments from
  their names.

## PDF files

```ts
const grouping = groupRows(orders, ['country']);
const totals = aggregate(grouping, orders, { total: 'sum' });
const table = pdfTable(orders, {
	title: 'Orders',
	columns: [
		'id',
		{ field: 'name', href: (name, row) => `mailto:${row.email}` },
		{ field: 'total', format: { currency: 'EUR' } },
		{ field: 'day', format: 'date' }
	],
	groups: {
		list: grouping.flatten({ totals: 'bottom', grandTotal: 'bottom' }),
		label: (id) => `${grouping.group(id).value}`,
		totals: (id) => totals.get(id),
		totalLabel: (id) => (id === null ? 'All countries' : `Total ${grouping.group(id).value}`)
	}
});
const blob = await pdfBlob([table], {
	language: 'es-AR',
	footer: { right: ({ page, pages }) => `${page} / ${pages}` }
});
```

- Each table starts on a new page. Set `pageBreak: false` to put it below the table before it.
- The widths of the columns come from 500 rows, more or less. A longer text in another row goes in
  more lines.
- Columns that do not fit go on the next pages, with the first columns again.
- A total line tells its group: `Total Uruguay`. The last line says `Total`. `totalLabel` changes
  this text. It can be a text for all the lines, or a function of the group id. The function gets
  `null` for the grand total.
- A total line stays with two rows of its group or more, and a group heading is not the last line of
  a page. This applies when those lines fit on one page.
- A group that continues on the next page shows its heading again: `Uruguay (cont.)`. Give a function
  in `continued` for another text, or `false` for no such heading.
- The standard fonts show the letters of almost all Latin languages. Other scripts, and Vietnamese,
  need a TrueType font: `fallbackFonts: [pdfFont(bytes)]`. The file gets only the glyphs that it uses.
- A character that no font has stops the export with `PdfTextError`. With `onTextProblem`, the export
  continues, and the document shows `?`. A screen reader and a copy get the correct text.
- The export does not do the shaping of Arabic, Hebrew or the scripts of India. It reports them too.
- The fonts must have `glyf` outlines. A font with CFF outlines or a collection of fonts does not work.
- A function in `format` gets `null` for `row` on a line of totals.
- The key of a total is a field. For another type of value, give `{ value, format }`, for example the
  number of rows below a column of texts.
- A range in `merges` keeps the content of its first cell, as in a spreadsheet.
- The document has a structure for screen readers. It is not a claim of PDF/UA: the standard fonts are
  not in the file.

## Files to read

```ts
const { sheets } = await readXlsx(file);
const { rows, errors } = readRecords(sheets[0], {
	name: 'string',
	total: { type: 'number', required: true }
});
```

- The file can come from any person. `limits` sets the largest size, and `XlsxReadError` has a `code`.
- A formula comes with the value that the file keeps. The reader does not calculate it.

## Server rows

```ts
const source = createServerSource({
	row: parseOrder,
	load: (request, signal) => api(request, signal)
});
const stop = source.subscribe(() => (items = source.snapshot()));
source.setQuery({ sort: [{ field: 'total', direction: 'descending' }] });
```

- For `<Grid>`, use `serverRows` from `@human-kit/ui/grid/server`. It connects sort, filters, groups,
  selection and states by itself.
- Without it, give `items` and `source.view` to the `items` and `onRangeChange` of the grid.
- `row` makes a row from each value of the server. Without it, `load` gives the type of the rows.
- Rows without `id` need `getKey`, and TypeScript says so. Rows of an unknown type without `id` get
  their position as the key.

## Show values as

```ts
const shown = showAs(grouping, totals);
const part = shown.value(group, 'total', 'percentOfTotal');
```

A part is a fraction, so `0.25` is 25 %. Make it again after a change of the rows.

## Saved state

```ts
const layout = defineState(columns, { filter: (input) => parseFilter(items, input) });
const json = JSON.stringify(layout.save({ order, hidden, sort }));
const { values, dropped } = layout.parse(json);
```

`save` takes each text in `groups`, and `parse` keeps only the levels that are columns with a value.

`parse` never throws. It drops each part that it cannot use, and `dropped` tells which ones.

## Rules

- A group without conditions filters nothing.
- The operators `!=`, `notEquals`, `notContains` and `notIn` keep the blank values.
- A text test ignores case and accents. The `in` operator compares exact values.
- Blank values come last in both sort directions.
- After a change of one row, call `update` on the grouping first, and then on the aggregates.
- For rows that come and go, call `applyToGrouping` first, and then `applyToAggregates` for each
  set of aggregates. Do this before the next change of the grouping.
- `applyToGrouping` gives the id of an empty group to a new group of the same parent. `update` does
  not: for values that change without limit, pass the change to `applyToGrouping` with `updated`.
- `update` and the aggregates of a change cost the depth of the row. The lists of positions also move,
  and that costs a time that grows with the number of rows.
- The `merge` function of a custom aggregate must give the same result in each order.
- A CSV file gets a `'` before each text that a spreadsheet can read as a formula.
- Clipboard text keeps each cell as it is, so that a copy and a paste give the same values. The risk:
  a text such as `=1+1` can run as a formula in a spreadsheet. Set `escapeFormulas` when other persons
  can write your data.
- A raw copy and the editor must get the same `locale` and `timeZone`.
- A spreadsheet gets the local date and time of each `Date`. Set `timeZone: 'utc'` for the UTC ones.
- An export keeps the first 65,536 different texts one time. Each later text goes in its cell.
