# TagsInput TagRemove

## API reference

### TagsInput.TagRemove

Name: `TagsInput.TagRemove`
Description: The button that removes its tag. It is not in the page while the user cannot change the tags.

| Prop           | Type                   | Default               | Description                                                                                                      |
| -------------- | ---------------------- | --------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `children`     | `Snippet`              | an "x" icon           | The content of the button.                                                                                       |
| `aria-label`   | `string`               | `Remove` and the text | The accessible name of the button. The default is in the language of `LocaleProvider`, or in English without it. |
| `class`        | `string`               | `undefined`           | The CSS class names of the button.                                                                               |
| `...restProps` | `HTMLButtonAttributes` | `-`                   | Other attributes go to the `<button>`.                                                                           |

Data attributes:

- `data-tags-input-tag-remove`: always present.
- `data-hovered`, `data-pressed`: the state of the pointer.
