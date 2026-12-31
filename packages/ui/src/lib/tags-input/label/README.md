# TagsInput Label

## API reference

### TagsInput.Label

Name: `TagsInput.Label`
Description: The accessible name of the text field (`<label>`). A click on it goes to the text field.

| Prop           | Type                  | Default     | Description                           |
| -------------- | --------------------- | ----------- | ------------------------------------- |
| `children`     | `Snippet`             | `undefined` | The text.                             |
| `class`        | `string`              | `undefined` | The CSS class names of the label.     |
| `...restProps` | `HTMLLabelAttributes` | `-`         | Other attributes go to the `<label>`. |

Data attributes:

- `data-tags-input-label`: always present.
- `data-disabled`: the field is disabled.
