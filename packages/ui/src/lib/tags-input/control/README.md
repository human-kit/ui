# TagsInput Control

## API reference

### TagsInput.Control

Name: `TagsInput.Control`
Description: The box that looks like the field. A press on its empty space goes to the text field.

| Prop           | Type                             | Default     | Description                                 |
| -------------- | -------------------------------- | ----------- | ------------------------------------------- |
| `children`     | `Snippet`                        | `undefined` | The tags, the text field and the button.    |
| `class`        | `string`                         | `undefined` | The CSS class names of the element.         |
| `element`      | `HTMLDivElement \| null`         | `null`      | The element. Use `bind:element` to read it. |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`         | Other attributes go to the `<div>`.         |

Data attributes:

- `data-tags-input-control`: always present.
- `data-empty`, `data-disabled`, `data-readonly`, `data-invalid`, `data-focus-within`, `data-focus-visible`: the same as on `TagsInput.Root`.
