# Command Back

## API reference

### Command.Back

Name: `Command.Back`  
Description: Goes to the page before this one. It shows only in a page that an item opened.

| Prop           | Type                                | Default     | Description                                    |
| -------------- | ----------------------------------- | ----------- | ---------------------------------------------- |
| `children`     | `Snippet<[page: CommandItemData]>`  | `undefined` | The content. It receives the item of the page. |
| `class`        | `string`                            | `undefined` | The CSS class names of the element.            |
| `element`      | `HTMLButtonElement \| null`         | `null`      | A bindable reference to the element.           |
| `...restProps` | `HTMLAttributes<HTMLButtonElement>` | `-`         | The other attributes go to the element.        |

It shows `data-command-back` and the attributes of `Button.Root`, such as `data-pressed`.
