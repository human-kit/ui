# Pagination Status

## API reference

### Pagination.Status

Name: `Pagination.Status`  
Description: Says "Page 2 of 10". It is a polite live region.

| Prop           | Type                                       | Default          | Description                             |
| -------------- | ------------------------------------------ | ---------------- | --------------------------------------- |
| `children`     | `Snippet<[pagination: PaginationContext]>` | `"Page 2 of 10"` | The text.                               |
| `class`        | `string`                                   | `undefined`      | The CSS class names of the element.     |
| `element`      | `HTMLElement \| null`                      | `null`           | A bindable reference to the element.    |
| `...restProps` | `HTMLAttributes<HTMLElement>`              | `-`              | The other attributes go to the element. |

It shows `data-pagination-status`.
