# FileUpload Preview

## API reference

### FileUpload.Preview

Name: `FileUpload.Preview`  
Description: The picture of an image file.

| Prop           | Type                          | Default     | Description                                                                      |
| -------------- | ----------------------------- | ----------- | -------------------------------------------------------------------------------- |
| `children`     | `Snippet<[file: UploadFile]>` | `undefined` | Shows for all of the other files, and for an image that the browser cannot draw. |
| `alt`          | `string`                      | `''`        | The text for the image. It is empty because the name of the file is next to it.  |
| `class`        | `string`                      | `undefined` | The CSS class names of the element.                                              |
| `element`      | `HTMLImageElement \| null`    | `null`      | A bindable reference to the element.                                             |
| `...restProps` | `HTMLImgAttributes`           | `-`         | The other attributes go to the image.                                            |

It shows `data-file-upload-preview`.
