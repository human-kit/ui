# AlertDialog Cancel

## API reference

### AlertDialog.Cancel

Name: `AlertDialog.Cancel`  
Description: The safe answer. It closes the dialog, and it gets the focus when the dialog opens.

| Prop           | Type                        | Default     | Description                          |
| -------------- | --------------------------- | ----------- | ------------------------------------ |
| `disabled`     | `boolean`                   | `false`     | Disables the button.                 |
| `children`     | `Snippet`                   | `undefined` | The label.                           |
| `class`        | `string`                    | `undefined` | The CSS class names of the element.  |
| `element`      | `HTMLButtonElement \| null` | `null`      | A bindable reference to the element. |
| `...restProps` | `ButtonRootProps`           | `-`         | The props of `Button.Root`.          |

It shows `data-alert-dialog-cancel` and the attributes of `Button.Root`. It has `data-disabled` while an action runs.
