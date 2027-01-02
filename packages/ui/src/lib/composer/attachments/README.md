# Composer Attachments

## API reference

### Composer.Attachments

Name: `Composer.Attachments`  
Description: A `div` for the list of attachments. Its snippet gets the attachments with their status, progress and preview URL, and the functions to remove and retry them. The component is headless.

| Prop           | Type                                        | Default     | Description                      |
| -------------- | ------------------------------------------- | ----------- | -------------------------------- |
| `children`     | `Snippet<[ComposerAttachmentsRenderProps]>` | `undefined` | Renders the attachments.         |
| `element`      | `HTMLDivElement \| null`                    | `null`      | The element. Bindable.           |
| `...restProps` | `HTMLAttributes<HTMLDivElement>`            | `-`         | Other attributes of the element. |

Data attributes: `data-composer-attachments`, `data-empty`, `data-uploading`.

An attachment has `id`, `file`, `name`, `size`, `type`, `status` (`'uploading'`, `'done'` or `'error'`), `progress` (0 to 1), `url`, `previewUrl`, `error` and `inline`.

`remove` and `retry` keep the focus of a keyboard user. When the button that the user pressed goes away, the editor takes the focus.
