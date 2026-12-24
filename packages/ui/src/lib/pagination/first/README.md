# Pagination First

## API reference

### Pagination.First

Name: `Pagination.First`  
Description: Goes to the first page.

| Prop           | Type                  | Default     | Description                                                          |
| -------------- | --------------------- | ----------- | -------------------------------------------------------------------- |
| `disabled`     | `boolean`             | `false`     | Disables the control.                                                |
| `children`     | `Snippet`             | `undefined` | The content, for example an icon. The name comes from the component. |
| `class`        | `string`              | `undefined` | The CSS class names of the element.                                  |
| `element`      | `HTMLElement \| null` | `null`      | A bindable reference to the element.                                 |
| `...restProps` | `HTMLAttributes`      | `-`         | The other attributes go to the link or the button.                   |

It shows `data-pagination-first`, `data-disabled`, and `data-pressed` during a press.
