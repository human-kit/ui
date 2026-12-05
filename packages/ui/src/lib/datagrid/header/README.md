<!-- markdownlint-disable MD024 -->

# DataGrid.Header

## API reference

### DataGrid.Header

Name: `DataGrid.Header`
Description: Header rowgroup for a `DataGrid`, typically containing a single row of sortable or static column headers.

Public prop type: `DataGridHeaderProps`

| Prop       | Type      | Default     | Description                                            |
| ---------- | --------- | ----------- | ------------------------------------------------------ |
| `class`    | `string`  | `''`        | Class names for the `div` element (`role="rowgroup"`). |
| `children` | `Snippet` | `undefined` | Header rows and columns.                               |

### Context utilities

Name: `DataGrid.Header` section context
Description: Publishes the `header` section scope for descendant rows and cells.

| Prop                        | Type                           | Default | Description                      |
| --------------------------- | ------------------------------ | ------- | -------------------------------- |
| `useDataGridSectionContext` | `() => DataGridSectionContext` | `-`     | Reads the current section scope. |
