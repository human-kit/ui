# Command Loading

## API reference

### Command.Loading

Name: `Command.Loading`  
Description: Shows while results are on their way.

| Prop           | Type                             | Default      | Description                             |
| -------------- | -------------------------------- | ------------ | --------------------------------------- |
| `children`     | `Snippet`                        | `"Loading…"` | The text.                               |
| `class`        | `string`                         | `undefined`  | The CSS class names of the element.     |
| `element`      | `HTMLDivElement \| null`         | `null`       | A bindable reference to the element.    |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`          | The other attributes go to the element. |

It shows `data-command-loading`.
