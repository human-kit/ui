# FileUpload List

## API reference

### FileUpload.List

Name: `FileUpload.List`  
Description: The files. It makes a ul, and nothing while there are no files.

| Prop           | Type                               | Default     | Description                                    |
| -------------- | ---------------------------------- | ----------- | ---------------------------------------------- |
| `children`     | `Snippet<[file: UploadFile]>`      | `-`         | Draws one file. Put a `FileUpload.Item` in it. |
| `class`        | `string`                           | `undefined` | The CSS class names of the element.            |
| `element`      | `HTMLUListElement \| null`         | `null`      | A bindable reference to the element.           |
| `...restProps` | `HTMLAttributes<HTMLUListElement>` | `-`         | The other attributes go to the element.        |

It shows `data-file-upload-list`.
