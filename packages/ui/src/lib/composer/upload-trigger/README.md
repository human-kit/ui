# Composer UploadTrigger

## API reference

### Composer.UploadTrigger

Name: `Composer.UploadTrigger`  
Description: A button that opens the file picker of the browser. The composer uploads the picked files with `upload`. Without `upload` the button is disabled.

| Prop           | Type                        | Default | Description                     |
| -------------- | --------------------------- | ------- | ------------------------------- |
| `element`      | `HTMLButtonElement \| null` | `null`  | The element. Bindable.          |
| `...restProps` | `HTMLButtonAttributes`      | `-`     | Other attributes of the button. |

Data attributes: `data-disabled`, `data-focus-visible`.
