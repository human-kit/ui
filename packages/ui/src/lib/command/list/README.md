# Command List

## API reference

### Command.List

Name: `Command.List`  
Description: The rows that agree with the query, in their groups.

| Prop           | Type                               | Default                 | Description                                |
| -------------- | ---------------------------------- | ----------------------- | ------------------------------------------ |
| `children`     | `Snippet<[item: CommandItemData]>` | `-`                     | Draws one row. Put a `Command.Item` in it. |
| `heading`      | `Snippet<[group: string]>`         | `the name of the group` | Draws the heading of a group.              |
| `groupClass`   | `string`                           | `undefined`             | The CSS class names of the box of a group. |
| `headingClass` | `string`                           | `undefined`             | The CSS class names of a heading.          |
| `virtualized`  | `boolean`                          | `more than 100 rows`    | Draws only the rows near the viewport.     |
| `class`        | `string`                           | `undefined`             | The CSS class names of the element.        |
| `element`      | `HTMLDivElement \| null`           | `null`                  | A bindable reference to the element.       |
| `...restProps` | `HTMLAttributes<HTMLDivElement>`   | `-`                     | The other attributes go to the element.    |

It shows `data-command-list`, `data-empty`, `data-loading` and `data-virtualized`. In it, `data-command-group` and `data-command-heading`.
