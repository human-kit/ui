# FileUpload Remove

## API reference

### FileUpload.Remove

Name: `FileUpload.Remove`  
Description: Takes the file out of the list, and stops its upload.

| Prop           | Type                        | Default     | Description                                     |
| -------------- | --------------------------- | ----------- | ----------------------------------------------- |
| `disabled`     | `boolean`                   | `false`     | Disables the button.                            |
| `children`     | `Snippet`                   | `undefined` | The content. The name comes from the component. |
| `class`        | `string`                    | `undefined` | The CSS class names of the element.             |
| `element`      | `HTMLButtonElement \| null` | `null`      | A bindable reference to the element.            |
| `...restProps` | `ButtonRootProps`           | `-`         | The other props go to the button.               |

It shows `data-file-upload-remove`.
