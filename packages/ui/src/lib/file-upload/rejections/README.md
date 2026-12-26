# FileUpload Rejections

## API reference

### FileUpload.Rejections

Name: `FileUpload.Rejections`  
Description: The files that the component did not take the last time, with the reasons.

| Prop           | Type                                  | Default       | Description                             |
| -------------- | ------------------------------------- | ------------- | --------------------------------------- |
| `children`     | `Snippet<[rejection: FileRejection]>` | `the message` | Draws one rejected file.                |
| `itemClass`    | `string`                              | `undefined`   | The CSS class names of each row.        |
| `class`        | `string`                              | `undefined`   | The CSS class names of the element.     |
| `element`      | `HTMLUListElement \| null`            | `null`        | A bindable reference to the element.    |
| `...restProps` | `HTMLAttributes<HTMLUListElement>`    | `-`           | The other attributes go to the element. |

It shows `data-file-upload-rejections`, and `data-reason` on each row with `type`, `size`, `count` or `custom`.
