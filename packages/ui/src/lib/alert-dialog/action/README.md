# AlertDialog Action

## API reference

### AlertDialog.Action

Name: `AlertDialog.Action`  
Description: The answer that does something. It closes the dialog when the work ends.

| Prop           | Type                              | Default     | Description                                                                               |
| -------------- | --------------------------------- | ----------- | ----------------------------------------------------------------------------------------- |
| `onAction`     | `() => unknown`                   | `undefined` | What the button does. A promise holds the dialog open. `false` or an error keeps it open. |
| `disabled`     | `boolean`                         | `false`     | Disables the button.                                                                      |
| `type`         | `'button' \| 'submit' \| 'reset'` | `'button'`  | A submit button sends its form and does not close the dialog.                             |
| `children`     | `Snippet`                         | `undefined` | The label.                                                                                |
| `class`        | `string`                          | `undefined` | The CSS class names of the element.                                                       |
| `element`      | `HTMLButtonElement \| null`       | `null`      | A bindable reference to the element.                                                      |
| `...restProps` | `ButtonRootProps`                 | `-`         | The props of `Button.Root`.                                                               |

It shows `data-alert-dialog-action` and the attributes of `Button.Root`, such as `data-pending`.
