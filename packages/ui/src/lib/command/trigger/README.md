# Command Trigger

## API reference

### Command.Trigger

Name: `Command.Trigger`  
Description: The button that opens the dialog. It takes the props of `Dialog.Trigger`.

| Prop       | Type                        | Default     | Description                          |
| ---------- | --------------------------- | ----------- | ------------------------------------ |
| `children` | `Snippet`                   | `undefined` | The content.                         |
| `class`    | `string`                    | `undefined` | The CSS class names of the element.  |
| `element`  | `HTMLButtonElement \| null` | `null`      | A bindable reference to the element. |

It tells the `hotkey` of the root in `aria-keyshortcuts`. It shows the attributes of `Dialog.Trigger`, such as `data-pressed`.
