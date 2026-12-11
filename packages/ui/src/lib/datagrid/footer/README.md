<!-- markdownlint-disable MD024 -->

# DataGrid.Footer

## API reference

### DataGrid.Footer

Name: `DataGrid.Footer`
Description: Footer rowgroup for summary rows or aggregate information. In v1 it is semantic only and excluded from keyboard navigation.

Public prop type: `DataGridFooterProps`

| Prop       | Type      | Default     | Description                                        |
| ---------- | --------- | ----------- | -------------------------------------------------- |
| `class`    | `string`  | `''`        | Class names for the `div` element (`role="none"`). |
| `children` | `Snippet` | `undefined` | Footer rows.                                       |

### Context utilities

Name: `DataGrid.Footer` section context
Description: Publishes the `footer` section scope for descendant rows and cells.

| Prop                        | Type                           | Default | Description                      |
| --------------------------- | ------------------------------ | ------- | -------------------------------- |
| `useDataGridSectionContext` | `() => DataGridSectionContext` | `-`     | Reads the current section scope. |
