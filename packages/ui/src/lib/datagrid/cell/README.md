<!-- markdownlint-disable MD024 -->

# DataGrid.Cell

## API reference

### DataGrid.Cell

Name: `DataGrid.Cell`
Description: DataGrid data cell part. In body scope it participates in roving focus and row selection. In footer scope it renders semantic summary cells only.

Public prop type: `DataGridCellProps`

| Prop          | Type      | Default     | Description                                                                                                                                                                           |
| ------------- | --------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `class`       | `string`  | `''`        | Class names for the rendered `div` (`gridcell` or `rowheader`).                                                                                                                       |
| `children`    | `Snippet` | `undefined` | Cell content.                                                                                                                                                                         |
| `columnIndex` | `number`  | `undefined` | Index of the column of the cell. Set it when the row skips columns.                                                                                                                   |
| `span`        | `number`  | `undefined` | Makes the cell a filler for this many columns from `columnIndex`: as wide as they are together, kept so while one is resized. Hidden from assistive technology, no focus, no content. |

### Context utilities

Name: `DataGrid.Cell` dependencies
Description: Consumes row context and table context to derive column semantics and keyboard behavior.

| Prop                    | Type                       | Default | Description                                              |
| ----------------------- | -------------------------- | ------- | -------------------------------------------------------- |
| `useDataGridRowContext` | `() => DataGridRowContext` | `-`     | Reads row scope and cell order.                          |
| `useDataGridContext`    | `() => DataGridContext`    | `-`     | Reads table focus, column metadata, and selection state. |

### Events and state

Name: `DataGrid.Cell` events
Description: A cell holds no handlers and no copies of row or column state; the parts that own them answer for it.

| Topic          | Behavior                                                                                                                                                                                                                                                                                                                                           |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Press and keys | `DataGrid.Root` listens once for `click`, `keydown` and `focusin`, finds the cell from the event target, and runs the row press, the keyboard navigation and the focus tracking. A cell adds no listeners.                                                                                                                                         |
| Interactive    | A `DataGrid.InteractiveCell` answers only the events whose target is the cell itself, so the controls inside it keep their own keys and clicks.                                                                                                                                                                                                    |
| Row state      | `data-row-selected`, `data-actionable`, `data-selection-disabled`, `data-disabled` and `aria-disabled` are read from the row, which works each out once for all its cells.                                                                                                                                                                         |
| Column state   | The role, `aria-colindex`, `data-column-index`, hidden state and the pin of the cell come from one entry per column (`getColumnLayoutAt`), built once per layout.                                                                                                                                                                                  |
| Focus          | The cell reads its focus (`tabindex`, `data-focused`, `data-focus-visible`) as one number, so a focus move changes only the two cells that lose and gain it.                                                                                                                                                                                       |
| Effects        | A cell creates five Svelte effects beyond what its parent's `{#each}` makes: one action that ends its registrations (`{@attach}` is three, `bind:this` two), one for the focus registry, one for its attributes, and the children block with its branch. `datagrid-cell-effects.test.ts` counts them in Svelte's effect tree and fails above five. |
| Attributes     | The cell builds its attributes as one object (`cell-attributes.ts`) with only the ones that have a value, then spreads it before the consumer's props, which still win. Its own `style` is one string placed after the consumer's `style`, so the cell's declarations win as the `style:` directives did. An empty `class` is left off.            |
