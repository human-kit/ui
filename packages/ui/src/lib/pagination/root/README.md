# Pagination Root

## API reference

### Pagination.Root

Name: `Pagination.Root`  
Description: The pages of a long list. It makes a nav with a name.

| Prop               | Type                                       | Default     | Description                                                              |
| ------------------ | ------------------------------------------ | ----------- | ------------------------------------------------------------------------ |
| `page`             | `number`                                   | `undefined` | The current page, from 1. Use `bind:page`.                               |
| `defaultPage`      | `number`                                   | `1`         | The page at the start, when you give no `page`.                          |
| `count`            | `number`                                   | `undefined` | How many pages there are.                                                |
| `total`            | `number`                                   | `undefined` | How many items there are. With `pageSize`, it gives the number of pages. |
| `pageSize`         | `number`                                   | `10`        | How many items a page has. Use `bind:pageSize`.                          |
| `hasNext`          | `boolean`                                  | `true`      | There is a next page. Use it when you give no `count` and no `total`.    |
| `siblings`         | `number`                                   | `1`         | How many pages show on each side of the current one.                     |
| `href`             | `(page: number) => string`                 | `undefined` | The address of a page. The controls are then links.                      |
| `disabled`         | `boolean`                                  | `false`     | Disables all of the controls.                                            |
| `onPageChange`     | `(page: number) => void`                   | `undefined` | The user went to a different page.                                       |
| `onPageSizeChange` | `(pageSize: number) => void`               | `undefined` | `setPageSize` changed the page size.                                     |
| `children`         | `Snippet<[pagination: PaginationContext]>` | `undefined` | The parts. The snippet receives the state.                               |
| `class`            | `string`                                   | `undefined` | The CSS class names of the element.                                      |
| `element`          | `HTMLElement \| null`                      | `null`      | A bindable reference to the element.                                     |
| `...restProps`     | `HTMLAttributes<HTMLElement>`              | `-`         | The other attributes go to the element.                                  |

It shows `data-pagination-root` and `data-disabled`.

### Context utilities

`getPaginationContext()` gives the state around a part of your own: `page`, `count`, `pageSize`, `total`, `from`, `to`, `places`, `hasPrevious`, `hasNext`, `setPage` and `setPageSize`.
