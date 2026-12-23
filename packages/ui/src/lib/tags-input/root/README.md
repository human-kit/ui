# TagsInput Root

## API reference

### TagsInput.Root

Name: `TagsInput.Root`
Description: The tags, the checks and the keys of the field.

| Prop              | Type                                                             | Default     | Description                                                                                   |
| ----------------- | ---------------------------------------------------------------- | ----------- | --------------------------------------------------------------------------------------------- |
| `value`           | `string[]`                                                       | `undefined` | The tags. You can bind it with `bind:value`.                                                  |
| `defaultValue`    | `string[]`                                                       | `[]`        | The tags at the start, for when you give no `value`. A form reset goes back to them.          |
| `onChange`        | `(value: string[], details: TagsInputChangeDetails) => void`     | `undefined` | The component calls it when the list of the tags changes.                                     |
| `onReject`        | `(rejection: TagsInputRejection) => void`                        | `undefined` | The component calls it for each tag that it does not accept, with the reason and a message.   |
| `delimiters`      | `string[]`                                                       | `[',']`     | The texts that end a tag. `Enter` always ends a tag, and a line break does in a paste.        |
| `addOnBlur`       | `boolean`                                                        | `false`     | Makes a tag from the typed text when the focus leaves the field.                              |
| `editable`        | `boolean`                                                        | `false`     | The user can change the text of a tag.                                                        |
| `max`             | `number`                                                         | `undefined` | The largest number of tags.                                                                   |
| `allowDuplicates` | `boolean`                                                        | `false`     | Accepts a tag that is already in the list.                                                    |
| `validate`        | `RegExp \| ((tag: string, tags: string[]) => boolean \| string)` | `undefined` | The check for each new tag. A function returns `true`, `false`, or a message for the user.    |
| `normalize`       | `(tag: string) => string`                                        | `undefined` | Changes each text before the checks, for example to lower case. The default is a trim.        |
| `disabled`        | `boolean`                                                        | `false`     | Disables the field and the tags.                                                              |
| `readonly`        | `boolean`                                                        | `false`     | The user can read the tags but not change them.                                               |
| `required`        | `boolean`                                                        | `false`     | The form must have one tag or more.                                                           |
| `invalid`         | `boolean`                                                        | `false`     | Marks the value as invalid. `aria-invalid` does the same.                                     |
| `name`            | `string`                                                         | `undefined` | The name in a form. The form submits one entry with this name for each tag.                   |
| `id`              | `string`                                                         | generated   | The id of the root element. The other ids start with it.                                      |
| `children`        | `Snippet<[{ add, remove, clear, rejection }]>`                   | `undefined` | The parts. `rejection` is the last tag that the field did not accept, until the text changes. |
| `class`           | `string`                                                         | `undefined` | The CSS class names of the element.                                                           |
| `element`         | `HTMLDivElement \| null`                                         | `null`      | The element. Use `bind:element` to read it.                                                   |
| `...restProps`    | `HTMLAttributes<HTMLDivElement>`                                 | `-`         | Other attributes go to the `<div>`.                                                           |

The `TagsInputChangeDetails` of `onChange` have the `reason` (`add`, `edit`, `remove`, `clear` or `reset`), the tags in `added` and `removed`, and all of the `previous` tags. To undo, write `previous` back.

A `TagsInputRejection` has the `tag`, the `reason` (`duplicate`, `max` or `invalid`) and a `message` for the user.

Data attributes:

- `data-tags-input-root`: always present.
- `data-empty`: there is no tag and no text.
- `data-rejected`: the reason why the field did not accept the text.
- `data-invalid`: the value is invalid, or the field did not accept the text.
- `data-disabled`, `data-readonly`, `data-required`: the state from the props.
- `data-focus-within`: the focus is in the component.
- `data-focus-visible`: the text field shows the focus of the keyboard.
