# FileUpload ItemStatus

## API reference

### FileUpload.ItemStatus

Name: `FileUpload.ItemStatus`  
Description: The size of the file and its status, for example "1.2 MB · Uploading 40%".

| Prop           | Type                                    | Default     | Description                             |
| -------------- | --------------------------------------- | ----------- | --------------------------------------- |
| `children`     | `Snippet<[{ status, progress, text }]>` | `the text`  | Draws the status.                       |
| `class`        | `string`                                | `undefined` | The CSS class names of the element.     |
| `element`      | `HTMLSpanElement \| null`               | `null`      | A bindable reference to the element.    |
| `...restProps` | `HTMLAttributes<HTMLSpanElement>`       | `-`         | The other attributes go to the element. |

It shows `data-file-upload-item-status` and `data-status`.
