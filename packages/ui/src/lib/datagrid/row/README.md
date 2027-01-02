<!-- markdownlint-disable MD024 -->

# DataGrid.Row

## API reference

### DataGrid.Row

Name: `DataGrid.Row`
Description: Semantic table row part used in the header, body, or footer. In body scope it reflects row focus, selection, and disabled state.

Public prop type: `DataGridRowProps`

| Prop        | Type               | Default     | Description                                                                                         |
| ----------- | ------------------ | ----------- | --------------------------------------------------------------------------------------------------- |
| `id`        | `string \| number` | `undefined` | Stable row identifier used for selection state in `DataGrid.Body`.                                  |
| `disabled`  | `boolean`          | `false`     | Marks a body row as non-selectable.                                                                 |
| `textValue` | `string`           | `undefined` | Text that names the row in the label of its selection checkbox. Without it, the label has the `id`. |
| `class`     | `string`           | `''`        | Class names for the `div` element (`role="row"`).                                                   |
| `children`  | `Snippet`          | `undefined` | Row cells.                                                                                          |

### Context utilities

Name: `DataGrid.Row` row context
Description: Publishes row registration and cell-order helpers to descendant cells.

| Prop                    | Type                       | Default | Description                                          |
| ----------------------- | -------------------------- | ------- | ---------------------------------------------------- |
| `useDataGridRowContext` | `() => DataGridRowContext` | `-`     | Reads the current row token and cell-order contract. |
