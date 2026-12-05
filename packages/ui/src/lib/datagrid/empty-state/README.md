<!-- markdownlint-disable MD024 -->

# DataGrid.EmptyState

## API reference

### DataGrid.EmptyState

Name: `DataGrid.EmptyState`
Description: Convenience part for rendering a semantic empty row inside `DataGrid.Body` when no data rows are registered.

Public prop type: `DataGridEmptyStateProps`

| Prop       | Type      | Default     | Description                                             |
| ---------- | --------- | ----------- | ------------------------------------------------------- |
| `class`    | `string`  | `''`        | Class names for the generated empty row.                |
| `children` | `Snippet` | `undefined` | Empty-state content rendered inside the generated cell. |

### Context utilities

Name: `DataGrid.EmptyState` body context
Description: Reads body scope and table column count to generate a valid empty row.

| Prop                        | Type                           | Default | Description                                      |
| --------------------------- | ------------------------------ | ------- | ------------------------------------------------ |
| `useDataGridContext`        | `() => DataGridContext`        | `-`     | Reads the current table state.                   |
| `useDataGridSectionContext` | `() => DataGridSectionContext` | `-`     | Ensures the part is used inside `DataGrid.Body`. |
