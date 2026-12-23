# Composer Root

## API reference

### Composer.Root

Name: `Composer.Root`  
Description: Holds the editor state, the commands and the attachments. It makes a `div` with `data-composer-root`, and the other parts read its context. The component is headless.

| Prop                  | Type                                          | Default         | Description                                                               |
| --------------------- | --------------------------------------------- | --------------- | ------------------------------------------------------------------------- |
| `value`               | `ComposerValue`                               | `undefined`     | The document as ProseMirror JSON. Bindable.                               |
| `defaultValue`        | `ComposerValue`                               | `undefined`     | The document at the start, when there is no `value`.                      |
| `onValueChange`       | `(value: ComposerValue) => void`              | `undefined`     | Called with the new document after each change by the user.               |
| `schema`              | `Schema`                                      | default schema  | The ProseMirror schema. Read once.                                        |
| `placeholder`         | `string`                                      | `undefined`     | The hint of the empty editor.                                             |
| `disabled`            | `boolean`                                     | `false`         | Stops all edits and commands.                                             |
| `readonly`            | `boolean`                                     | `false`         | Stops the edits. The text stays selectable.                               |
| `maxLength`           | `number`                                      | `undefined`     | The maximum number of characters.                                         |
| `submitOn`            | `'enter' \| 'mod+enter' \| 'none'`            | `'none'`        | The key that sends the message.                                           |
| `hasSendButton`       | `boolean`                                     | `true`          | Whether your application has a send button. See "Enter on a phone".       |
| `onSubmit`            | `(detail: ComposerSubmitDetail) => void`      | `undefined`     | Called when the user sends the message.                                   |
| `upload`              | `ComposerUpload`                              | `undefined`     | Uploads a file and returns its URL.                                       |
| `attachmentMode`      | `'inline' \| 'attachments'`                   | `'attachments'` | Where an uploaded image goes.                                             |
| `accept`              | `string`                                      | `'image/*'`     | The files that the composer takes.                                        |
| `onAttachmentsChange` | `(attachments: ComposerAttachment[]) => void` | `undefined`     | Called when an attachment is added, changes or is removed.                |
| `plugins`             | `Plugin[]`                                    | `[]`            | More ProseMirror plugins, before the plugins of the composer. Read once.  |
| `formatAnnouncement`  | `(name, active) => string \| null`            | `undefined`     | The text of a format announcement. The default is "Bold on" and the like. |
| `context`             | `ComposerContext`                             | `undefined`     | The state of the composer. Bindable.                                      |
| `children`            | `Snippet<[ComposerContext]>`                  | `undefined`     | The parts. The snippet gets the context.                                  |
| `...restProps`        | `HTMLAttributes<HTMLDivElement>`              | `-`             | Other attributes of the element.                                          |

Data attributes: `data-disabled`, `data-readonly`, `data-empty`, `data-focused`, `data-uploading`, `data-failed`, `data-limit-reached`.

### Context utilities

- `getComposerContext()` returns the `ComposerContext` of the nearest root.
- The context has `state`, `view`, `value`, `text`, `isEmpty`, `characterCount`, `remaining`, `link`, `attachments`, `uploading` and `failed`.
- `isEmpty` is `true` when there is no text but spaces, no chip, no image and no attachment.
- `submit` returns `false` and calls nothing while an attachment uploads (`uploading`) or has failed (`failed`). A retry or a remove lets the message go.
- A file that falls on the root, outside the editor, is taken as a file that falls on the editor. A root that cannot take files keeps the browser from opening them.
- Its methods are `run`, `can`, `isActive`, `setLink`, `removeLink`, `insertImage`, `insertText`, `replaceRange`, `focus`, `clear` and `submit`.
- For files, it has `uploadFiles`, `removeAttachment`, `retryAttachment` and `openFilePicker`.
