# Command Error

## API reference

### Command.Error

Name: `Command.Error`  
Description: Shows when `load` failed.

| Prop           | Type                             | Default        | Description                                |
| -------------- | -------------------------------- | -------------- | ------------------------------------------ |
| `children`     | `Snippet<[{ error, retry }]>`    | `a short text` | The text, and a button that calls `retry`. |
| `class`        | `string`                         | `undefined`    | The CSS class names of the element.        |
| `element`      | `HTMLDivElement \| null`         | `null`         | A bindable reference to the element.       |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`            | The other attributes go to the element.    |

It shows `data-command-error`.
