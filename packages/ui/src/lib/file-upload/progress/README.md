# FileUpload Progress

## API reference

### FileUpload.Progress

Name: `FileUpload.Progress`  
Description: The progress bar of one file, for the time that it uploads.

| Prop           | Type                                  | Default     | Description                                                           |
| -------------- | ------------------------------------- | ----------- | --------------------------------------------------------------------- |
| `children`     | `Snippet<[progress: number \| null]>` | `undefined` | The bar. The progress is from 0 to 1, or `null` when nobody knows it. |
| `class`        | `string`                              | `undefined` | The CSS class names of the element.                                   |
| `element`      | `HTMLDivElement \| null`              | `null`      | A bindable reference to the element.                                  |
| `...restProps` | `HTMLAttributes<HTMLDivElement>`      | `-`         | The other attributes go to the element.                               |

It shows `data-file-upload-progress` and `data-indeterminate`.
