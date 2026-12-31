# Command Empty

## API reference

### Command.Empty

Name: `Command.Empty`  
Description: The text for no results.

| Prop           | Type                             | Default                  | Description                             |
| -------------- | -------------------------------- | ------------------------ | --------------------------------------- |
| `children`     | `Snippet<[query: string]>`       | `"No results available"` | The text.                               |
| `class`        | `string`                         | `undefined`              | The CSS class names of the element.     |
| `element`      | `HTMLDivElement \| null`         | `null`                   | A bindable reference to the element.    |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`                      | The other attributes go to the element. |

It shows `data-command-empty`.
