# FileUpload Root

## API reference

### FileUpload.Root

Name: `FileUpload.Root`  
Description: The files and their uploads. It makes a div, which is a group when you give it a name.

| Prop            | Type                                                 | Default     | Description                                                                |
| --------------- | ---------------------------------------------------- | ----------- | -------------------------------------------------------------------------- |
| `files`         | `UploadFile[]`                                       | `undefined` | The files in the list. Use `bind:files`.                                   |
| `defaultFiles`  | `UploadFile[]`                                       | `undefined` | The files at the start, for example the ones on the server.                |
| `upload`        | `(file, { signal, onProgress }) => Promise<unknown>` | `undefined` | Sends one file, and returns its address or an object with a `url`.         |
| `autoUpload`    | `boolean`                                            | `true`      | Starts the upload when the user adds the file. With `false`, call `start`. |
| `concurrency`   | `number`                                             | `3`         | How many files upload at the same time.                                    |
| `accept`        | `string`                                             | `undefined` | The types of file, as in the `accept` attribute of an input.               |
| `maxSize`       | `number`                                             | `undefined` | The largest size of one file, in bytes.                                    |
| `maxFiles`      | `number`                                             | `Infinity`  | The largest number of files. With 1, a new file replaces the present one.  |
| `validate`      | `(file: File) => string \| null \| undefined`        | `undefined` | Your own check. It returns the reason for a file that you do not want.     |
| `disabled`      | `boolean`                                            | `false`     | Disables all of the parts.                                                 |
| `name`          | `string`                                             | `undefined` | The name of the value in a form.                                           |
| `getValue`      | `(file: UploadFile) => string \| undefined`          | `file.url`  | The value in the form of a file that is on the server.                     |
| `pasteAnywhere` | `boolean`                                            | `false`     | Takes the files that the user pastes on all of the page.                   |
| `onFilesChange` | `(files: UploadFile[]) => void`                      | `undefined` | The list, a status or a progress changed.                                  |
| `onReject`      | `(rejections: FileRejection[]) => void`              | `undefined` | The component did not take some files.                                     |
| `onRemove`      | `(file: UploadFile) => void`                         | `undefined` | The user removed a file, for example to delete it on the server.           |
| `onUploadEnd`   | `(file: UploadFile) => void`                         | `undefined` | An upload ended, with or without an error.                                 |
| `children`      | `Snippet<[FileUploadContext]>`                       | `undefined` | The parts. The snippet receives the state.                                 |
| `class`         | `string`                                             | `undefined` | The CSS class names of the element.                                        |
| `element`       | `HTMLDivElement \| null`                             | `null`      | A bindable reference to the element.                                       |
| `...restProps`  | `HTMLAttributes<HTMLDivElement>`                     | `-`         | The other attributes go to the element.                                    |

It shows `data-file-upload-root`, `data-empty`, `data-uploading`, `data-error`, `data-full` and `data-disabled`.

### Context utilities

`getFileUploadContext()` gives the state around a part of your own: `files`, `rejections`, `isUploading`, `hasError`, `isFull`, `add`, `start`, `remove`, `retry`, `cancel`, `clear` and `clearRejections`.
