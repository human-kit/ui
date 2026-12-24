# FileUpload Trigger

## API reference

### FileUpload.Trigger

Name: `FileUpload.Trigger`  
Description: A button that opens the picker.

| Prop           | Type                        | Default     | Description                                                            |
| -------------- | --------------------------- | ----------- | ---------------------------------------------------------------------- |
| `directory`    | `boolean`                   | `false`     | Opens the picker of folders, and takes all of the files in the folder. |
| `capture`      | `'environment' \| 'user'`   | `undefined` | Opens the back or the front camera of a phone.                         |
| `disabled`     | `boolean`                   | `false`     | Disables the button.                                                   |
| `children`     | `Snippet`                   | `undefined` | The content.                                                           |
| `class`        | `string`                    | `undefined` | The CSS class names of the element.                                    |
| `element`      | `HTMLButtonElement \| null` | `null`      | A bindable reference to the element.                                   |
| `...restProps` | `ButtonRootProps`           | `-`         | The other props go to the button.                                      |

It shows `data-file-upload-trigger`.
