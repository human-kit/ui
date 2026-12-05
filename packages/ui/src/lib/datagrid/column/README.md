<!-- markdownlint-disable MD024 MD060 -->

# DataGrid.Column

## API reference

### DataGrid.Column

Name: `DataGrid.Column`
Description: Logical metadata wrapper for a header column. It does not render DOM and is used to register stable column identity, row-header semantics, and width constraints.

Public prop type: `DataGridColumnProps`

| Prop           | Type                        | Default     | Description                                                                                                   |
| -------------- | --------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------- |
| `id`           | `string`                    | `-`         | Stable identifier for the column.                                                                             |
| `rowHeader`    | `boolean`                   | `false`     | Marks the associated body column as row-header cells.                                                         |
| `textValue`    | `string`                    | `undefined` | Optional spoken label used by `DataGrid.Root` sort announcements when it should differ from `id`.             |
| `width`        | `number \| \`${number}px\`` | `undefined` | Fixed column width. When set, the column keeps that width and user resize interactions are disabled.          |
| `defaultWidth` | `number \| \`${number}px\`` | `undefined` | Uncontrolled initial width hint for the column. The column remains user-resizable when a resizer is composed. |
| `minWidth`     | `number`                    | `undefined` | Minimum width in px enforced during resize interactions.                                                      |
| `maxWidth`     | `number`                    | `undefined` | Maximum width in px enforced during resize interactions.                                                      |
| `children`     | `Snippet`                   | `undefined` | Usually a single `DataGrid.ColumnHeaderCell`.                                                                 |

`DataGrid.SortTrigger` is the public sorting opt-in. Compose it inside `DataGrid.ColumnHeaderCell` when the owning column should be sortable.

`DataGrid.ColumnResizer` is the public resize opt-in. Compose it inside `DataGrid.ColumnHeaderCell` when the owning column should be resizable.

### Context utilities

Name: `DataGrid.Column` column context
Description: Provides column metadata to `DataGrid.ColumnHeaderCell`.

| Prop                       | Type                          | Default | Description                                                             |
| -------------------------- | ----------------------------- | ------- | ----------------------------------------------------------------------- |
| `useDataGridColumnContext` | `() => DataGridColumnContext` | `-`     | Reads the current column metadata and throws outside `DataGrid.Column`. |
