<!-- markdownlint-disable MD024 -->

# DataGrid.SectionRow

## API reference

### DataGrid.SectionRow

Name: `DataGrid.SectionRow`
Description: Full-width group header row inside `DataGrid.Body`. It has one cell that covers all the visible columns. It takes the focus as a row, but it is not in the selection and does not call `onRowAction`.

Public prop type: `DataGridSectionRowProps`

| Prop       | Type               | Default     | Description                                                                 |
| ---------- | ------------------ | ----------- | --------------------------------------------------------------------------- |
| `id`       | `string \| number` | `undefined` | Key of the item. It gives the row its place in the logical rows.            |
| `onAction` | `() => void`       | `undefined` | Called on click, and on `Enter` or `Space` while the section row has focus. |
| `class`    | `string`           | `''`        | Class names for the `div` element (`role="row"`).                           |
| `children` | `Snippet`          | `undefined` | Content of the single cell.                                                 |

Other attributes, for example `aria-expanded` or `data-*`, go to the row `div`.

### Data attributes

| Attribute                   | Element   | Description                                  |
| --------------------------- | --------- | -------------------------------------------- |
| `data-section-row`          | row       | Always set.                                  |
| `data-focused`              | row, cell | Set on the element that has the focus.       |
| `data-focus-visible`        | row, cell | Set when that focus comes from the keyboard. |
| `data-focus-within`         | row       | Set when the row or its cell has the focus.  |
| `data-focus-visible-within` | row       | Set when that focus comes from the keyboard. |
