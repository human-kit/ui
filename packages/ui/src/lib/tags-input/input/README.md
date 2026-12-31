# TagsInput Input

## API reference

### TagsInput.Input

Name: `TagsInput.Input`
Description: The text field for a new tag.

| Prop           | Type                       | Default     | Description                                                                                |
| -------------- | -------------------------- | ----------- | ------------------------------------------------------------------------------------------ |
| `children`     | `Snippet<[{ props }]>`     | `undefined` | A different text field, for example a `ComboBox.Input` for suggestions. Put `props` on it. |
| `class`        | `string`                   | `undefined` | The CSS class names of the text field.                                                     |
| `element`      | `HTMLInputElement \| null` | `null`      | The text field, when you give no `children`. Use `bind:element` to read it.                |
| `...restProps` | `HTMLInputAttributes`      | `-`         | Other attributes go to the `<input>`, for example `placeholder` or `type`.                 |

The `name`, `disabled`, `readonly`, `required` and `invalid` props are on `TagsInput.Root`.

Data attributes:

- `data-tags-input-input`: always present.
- `data-empty`: the text field has no text.
- `data-disabled`, `data-readonly`, `data-required`, `data-invalid`: the state of the root.
- `data-focused`: the focus is in the text field, and the arrow keys are not on a tag.
- `data-focus-visible`: the same, and the user works with the keyboard.
