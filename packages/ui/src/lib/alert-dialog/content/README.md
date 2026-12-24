# AlertDialog Content

## API reference

### AlertDialog.Content

Name: `AlertDialog.Content`  
Description: The modal panel, with `role="alertdialog"`.

| Prop                           | Type                             | Default             | Description                                            |
| ------------------------------ | -------------------------------- | ------------------- | ------------------------------------------------------ |
| `initialFocus`                 | `HTMLElement \| null`            | `the cancel button` | The element that gets the focus when the dialog opens. |
| `shouldCloseOnEscape`          | `boolean`                        | `true`              | Closes the dialog on the `Escape` key.                 |
| `shouldCloseOnInteractOutside` | `boolean`                        | `false`             | Closes the dialog on a press outside it.               |
| `children`                     | `Snippet`                        | `undefined`         | The content of the dialog.                             |
| `class`                        | `string`                         | `undefined`         | The CSS class names of the element.                    |
| `...restProps`                 | `HTMLAttributes<HTMLDivElement>` | `-`                 | The other attributes go to the element.                |

It shows `data-dialog-content`, `data-state`, `data-entering`, `data-exiting`, `data-starting-style`, `data-ending-style` and `data-pending`.
