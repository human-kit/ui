# Pagination Previous

## API reference

### Pagination.Previous

Name: `Pagination.Previous`  
Description: Goes one page back. At the first page it is disabled, and it stays in its place.

| Prop           | Type                  | Default     | Description                                                          |
| -------------- | --------------------- | ----------- | -------------------------------------------------------------------- |
| `disabled`     | `boolean`             | `false`     | Disables the control.                                                |
| `children`     | `Snippet`             | `undefined` | The content, for example an icon. The name comes from the component. |
| `class`        | `string`              | `undefined` | The CSS class names of the element.                                  |
| `element`      | `HTMLElement \| null` | `null`      | A bindable reference to the element.                                 |
| `...restProps` | `HTMLAttributes`      | `-`         | The other attributes go to the link or the button.                   |

It shows `data-pagination-previous`, `data-disabled`, and `data-pressed` during a press.
