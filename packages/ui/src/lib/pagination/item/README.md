# Pagination Item

## API reference

### Pagination.Item

Name: `Pagination.Item`  
Description: A page number, or a gap.

| Prop           | Type                  | Default                      | Description                                            |
| -------------- | --------------------- | ---------------------------- | ------------------------------------------------------ |
| `place`        | `PaginationPlace`     | `-`                          | The place that the snippet of `Pagination.List` gives. |
| `children`     | `Snippet`             | `the number, or an ellipsis` | The content.                                           |
| `class`        | `string`              | `undefined`                  | The CSS class names of the element.                    |
| `element`      | `HTMLElement \| null` | `null`                       | A bindable reference to the element.                   |
| `...restProps` | `HTMLAttributes`      | `-`                          | The other attributes go to the link or the button.     |

It shows `data-pagination-item`, `data-current` on the current page, `data-gap` on a gap, `data-disabled`, and `data-pressed` during a press.
