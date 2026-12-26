# Pagination Last

## API reference

### Pagination.Last

Name: `Pagination.Last`  
Description: Goes to the last page. It is disabled when the number of pages is not known.

| Prop           | Type                  | Default     | Description                                                          |
| -------------- | --------------------- | ----------- | -------------------------------------------------------------------- |
| `disabled`     | `boolean`             | `false`     | Disables the control.                                                |
| `children`     | `Snippet`             | `undefined` | The content, for example an icon. The name comes from the component. |
| `class`        | `string`              | `undefined` | The CSS class names of the element.                                  |
| `element`      | `HTMLElement \| null` | `null`      | A bindable reference to the element.                                 |
| `...restProps` | `HTMLAttributes`      | `-`         | The other attributes go to the link or the button.                   |

It shows `data-pagination-last`, `data-disabled`, and `data-pressed` during a press.
