# Command Item

## API reference

### Command.Item

Name: `Command.Item`  
Description: One row. It is a link when the item has `href`.

| Prop           | Type                          | Default     | Description                                        |
| -------------- | ----------------------------- | ----------- | -------------------------------------------------- |
| `item`         | `CommandItemData`             | `-`         | The item that the snippet of `Command.List` gives. |
| `children`     | `Snippet`                     | `the label` | The content of the row.                            |
| `class`        | `string`                      | `undefined` | The CSS class names of the element.                |
| `element`      | `HTMLElement \| null`         | `null`      | A bindable reference to the element.               |
| `...restProps` | `HTMLAttributes<HTMLElement>` | `-`         | The other attributes go to the element.            |

It shows `data-command-item`, `data-focused` on the active row, `data-focus-visible` when a key moved to it, and `data-disabled`. It shows `data-pressed` during a press, and `data-page` when it opens a page.
