# Composer Root

## API reference

### Composer.Root

Name: `Composer.Root`  
Description: Holds the editor state, the commands and the attachments. It makes a `div` with `data-composer-root`, and the other parts read its context. The component is headless.

| Prop                  | Type                                            | Default         | Description                                                               |
| --------------------- | ----------------------------------------------- | --------------- | ------------------------------------------------------------------------- |
| `value`               | `ComposerValue`                                 | `undefined`     | The document as JSON. Bindable.                                           |
| `defaultValue`        | `ComposerValue`                                 | `undefined`     | The document at the start, when there is no `value`.                      |
| `onValueChange`       | `(value: ComposerValue) => void`                | `undefined`     | Called with the new document after each change by the user.               |
| `schema`              | `Schema`                                        | default schema  | The schema of the document. Read once.                                    |
| `placeholder`         | `string`                                        | `undefined`     | The hint of the empty editor.                                             |
| `disabled`            | `boolean`                                       | `false`         | Stops all edits and commands.                                             |
| `readonly`            | `boolean`                                       | `false`         | Stops the edits. The text stays selectable.                               |
| `maxLength`           | `number`                                        | `undefined`     | The maximum number of characters.                                         |
| `submitOn`            | `'enter' \| 'mod+enter' \| 'none'`              | `'none'`        | The key that sends the message.                                           |
| `hasSendButton`       | `boolean`                                       | `true`          | Set it to `false` when there is no send button. See the notes.            |
| `onSubmit`            | `(detail: ComposerSubmitDetail) => void`        | `undefined`     | Called when the user sends the message. An empty message is not sent.     |
| `upload`              | `ComposerUpload`                                | `undefined`     | Uploads a file and returns its URL.                                       |
| `attachmentMode`      | `'inline' \| 'attachments'`                     | `'attachments'` | Where an uploaded image goes.                                             |
| `accept`              | `string`                                        | `'image/*'`     | The files that the composer takes.                                        |
| `onReject`            | `(rejections: ComposerFileRejection[]) => void` | `undefined`     | Called with the files that the composer did not take.                     |
| `onAttachmentsChange` | `(attachments: ComposerAttachment[]) => void`   | `undefined`     | Called when an attachment is added, changes or is removed.                |
| `plugins`             | `ComposerPlugin[]`                              | `[]`            | More editor plugins, before the plugins of the composer. Read once.       |
| `formatAnnouncement`  | `(name, active) => string \| null`              | `undefined`     | The text of a format announcement. The default is "Bold on" and the like. |
| `context`             | `ComposerContext`                               | `undefined`     | The state of the composer. Bindable.                                      |
| `children`            | `Snippet<[ComposerContext]>`                    | `undefined`     | The parts. The snippet gets the context.                                  |
| `...restProps`        | `HTMLAttributes<HTMLDivElement>`                | `-`             | Other attributes of the element.                                          |

Data attributes: `data-disabled`, `data-readonly`, `data-empty`, `data-focused`, `data-uploading`, `data-failed`, `data-limit-reached`.

### Notes

- With `submitOn="enter"`, Enter on a real keyboard sends, and Shift+Enter starts a new block. The Enter key of an on-screen keyboard starts a new block, because the page cannot see its Shift key.
- With `hasSendButton={false}`, the Enter key of the on-screen keyboard sends too.
- `Composer.Content` sets `enterkeyhint` to agree with this. `submitOn="mod+enter"` and `submitOn="none"` set nothing.
- An Android keyboard can hide which keyboard a key comes from. An Enter that is the first key of a real keyboard then starts a new block.

### Context utilities

- `getComposerContext()` returns the `ComposerContext` of the nearest root.
- The context has `state`, `view`, `value`, `text`, `isEmpty`, `characterCount`, `remaining`, `link`, `attachments`, `uploading` and `failed`.
- `isEmpty` is `true` when there is no text but spaces, no chip, no image and no attachment.
- `submit` returns `false` and calls nothing for an empty message (`isEmpty`). The send key does the same, and it adds no line.
- `submit` also returns `false` and calls nothing while an attachment uploads (`uploading`) or has failed (`failed`). A retry or a remove lets the message go.
- A file that falls on the root, outside the editor, is taken as a file that falls on the editor. A root that cannot take files keeps the browser from opening them.
- Its methods are `run`, `can`, `isActive`, `setLink`, `removeLink`, `insertImage`, `insertText`, `replaceRange`, `focus`, `clear` and `submit`.
- For files, it has `uploadFiles`, `removeAttachment`, `retryAttachment` and `openFilePicker`.
