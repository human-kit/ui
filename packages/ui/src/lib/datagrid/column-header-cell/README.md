<!-- markdownlint-disable MD024 -->

# DataGrid.ColumnHeaderCell

## API reference

### DataGrid.ColumnHeaderCell

Name: `DataGrid.ColumnHeaderCell`
Description: Focusable header cell for a column. It participates in roving focus, exposes `aria-sort` when a nested `DataGrid.SortTrigger` is present, and can host additional header actions.

Public prop type: `DataGridColumnHeaderCellProps`

- When a nested control like `DataGrid.ColumnResizer` receives focus, the header exposes `data-focus-within` / `data-focus-visible-within` instead of remaining `data-focused`.

| Prop       | Type      | Default     | Description                                                |
| ---------- | --------- | ----------- | ---------------------------------------------------------- |
| `class`    | `string`  | `''`        | Class names for the `div` element (`role="columnheader"`). |
| `children` | `Snippet` | `undefined` | Header content.                                            |

### Context utilities

Name: `DataGrid.ColumnHeaderCell` dependencies
Description: Consumes both column and row context to register a navigable header cell.

| Prop                       | Type                          | Default | Description                          |
| -------------------------- | ----------------------------- | ------- | ------------------------------------ |
| `useDataGridColumnContext` | `() => DataGridColumnContext` | `-`     | Reads current column metadata.       |
| `useDataGridRowContext`    | `() => DataGridRowContext`    | `-`     | Reads the current row token.         |
| `useDataGridContext`       | `() => DataGridContext`       | `-`     | Reads table focus and sorting state. |
