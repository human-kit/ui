# FileUpload Retry

## API reference

### FileUpload.Retry

Name: `FileUpload.Retry`  
Description: Sends the file again. It shows after an error or a stop.

| Prop           | Type                        | Default     | Description                                     |
| -------------- | --------------------------- | ----------- | ----------------------------------------------- |
| `children`     | `Snippet`                   | `undefined` | The content. The name comes from the component. |
| `class`        | `string`                    | `undefined` | The CSS class names of the element.             |
| `element`      | `HTMLButtonElement \| null` | `null`      | A bindable reference to the element.            |
| `...restProps` | `ButtonRootProps`           | `-`         | The other props go to the button.               |

It shows `data-file-upload-retry`.
