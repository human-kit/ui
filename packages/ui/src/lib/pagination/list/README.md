# Pagination List

## API reference

### Pagination.List

Name: `Pagination.List`  
Description: The places of the row. It makes a ul. It shows nothing when the number of pages is not known.

| Prop           | Type                                | Default                 | Description                             |
| -------------- | ----------------------------------- | ----------------------- | --------------------------------------- |
| `children`     | `Snippet<[place: PaginationPlace]>` | `an item with no style` | Draws one place.                        |
| `class`        | `string`                            | `undefined`             | The CSS class names of the element.     |
| `element`      | `HTMLUListElement \| null`          | `null`                  | A bindable reference to the element.    |
| `...restProps` | `HTMLAttributes<HTMLUListElement>`  | `-`                     | The other attributes go to the element. |

It shows `data-pagination-list`.
