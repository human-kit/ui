# FileUpload Dropzone

## API reference

### FileUpload.Dropzone

Name: `FileUpload.Dropzone`  
Description: The drop surface, which is also a button that opens the picker. It is a `Dropzone` with the limits of the root.

| Prop           | Type                                | Default     | Description                                   |
| -------------- | ----------------------------------- | ----------- | --------------------------------------------- |
| `children`     | `Snippet<[DropzoneRenderState]>`    | `undefined` | The content. The snippet receives `dragging`. |
| `disabled`     | `boolean`                           | `false`     | Disables the surface.                         |
| `class`        | `string`                            | `undefined` | The CSS class names of the element.           |
| `element`      | `HTMLButtonElement \| null`         | `null`      | A bindable reference to the element.          |
| `...restProps` | `HTMLAttributes<HTMLButtonElement>` | `-`         | The other attributes go to the element.       |

It shows the data attributes of `Dropzone`, such as `data-drop-target`.
