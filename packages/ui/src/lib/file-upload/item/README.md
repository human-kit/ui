# FileUpload Item

## API reference

### FileUpload.Item

Name: `FileUpload.Item`  
Description: One file. It makes a li.

| Prop           | Type                            | Default     | Description                                           |
| -------------- | ------------------------------- | ----------- | ----------------------------------------------------- |
| `file`         | `UploadFile`                    | `-`         | The file that the snippet of `FileUpload.List` gives. |
| `children`     | `Snippet`                       | `undefined` | The parts of the file.                                |
| `class`        | `string`                        | `undefined` | The CSS class names of the element.                   |
| `element`      | `HTMLLIElement \| null`         | `null`      | A bindable reference to the element.                  |
| `...restProps` | `HTMLAttributes<HTMLLIElement>` | `-`         | The other attributes go to the element.               |

It shows `data-file-upload-item` with the id, `data-status` with `ready`, `queued`, `uploading`, `done`, `error` or `canceled`, and `data-indeterminate`. `--file-progress` is the progress from 0 to 1.
