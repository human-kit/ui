# Command Shortcut

## API reference

### Command.Shortcut

Name: `Command.Shortcut`  
Description: Shows a shortcut with the names of the keys on this device.

| Prop           | Type                              | Default              | Description                             |
| -------------- | --------------------------------- | -------------------- | --------------------------------------- |
| `keys`         | `string`                          | `-`                  | The shortcut, for example `Mod+K`.      |
| `keyClass`     | `string`                          | `undefined`          | The CSS class names of each key.        |
| `children`     | `Snippet<[labels: string[]]>`     | `a kbd for each key` | Draws the keys.                         |
| `class`        | `string`                          | `undefined`          | The CSS class names of the element.     |
| `element`      | `HTMLSpanElement \| null`         | `null`               | A bindable reference to the element.    |
| `...restProps` | `HTMLAttributes<HTMLSpanElement>` | `-`                  | The other attributes go to the element. |

It shows `data-command-shortcut`. A screen reader skips it.
