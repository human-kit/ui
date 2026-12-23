# TagsInput Tag

## API reference

### TagsInput.Tag

Name: `TagsInput.Tag`
Description: One tag. During an edit, a text field takes the place of its content.

| Prop           | Type                              | Default     | Description                                 |
| -------------- | --------------------------------- | ----------- | ------------------------------------------- |
| `children`     | `Snippet`                         | required    | The text, and a `TagsInput.TagRemove`.      |
| `editClass`    | `string`                          | `undefined` | The CSS class names of the edit field.      |
| `class`        | `string`                          | `undefined` | The CSS class names of the tag.             |
| `element`      | `HTMLSpanElement \| null`         | `null`      | The element. Use `bind:element` to read it. |
| `...restProps` | `HTMLAttributes<HTMLSpanElement>` | `-`         | Other attributes go to the `<span>`.        |

Data attributes:

- `data-tags-input-tag`: always present.
- `data-focused`: the arrow keys are on the tag.
- `data-focus-visible`: the arrow keys are on the tag, and the user works with the keyboard.
- `data-editing`: the tag shows its edit field.
- `data-duplicate`: the field did not accept a second tag with the same text. It goes away when the text changes.
- `data-entering`, `data-exiting`: the tag comes in or goes out. It stays on the page until its CSS motion ends.
- `data-starting-style`, `data-ending-style`: the start of the enter, and the exit. A CSS transition uses the styles that you give them.
- `data-disabled`, `data-readonly`: the state from the props of the root.

The edit field has `data-tags-input-edit`.
