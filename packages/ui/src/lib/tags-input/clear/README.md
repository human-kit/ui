# TagsInput Clear

## API reference

### TagsInput.Clear

Name: `TagsInput.Clear`
Description: The button that removes all of the tags and the typed text.

| Prop           | Type                   | Default           | Description                                                                                                      |
| -------------- | ---------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------- |
| `children`     | `Snippet`              | an "x" icon       | The content of the button.                                                                                       |
| `aria-label`   | `string`               | `Remove all tags` | The accessible name of the button. The default is in the language of `LocaleProvider`, or in English without it. |
| `tabindex`     | `number`               | `-1`              | The place in the tab order. `Backspace` in the text field removes the tags.                                      |
| `class`        | `string`               | `undefined`       | The CSS class names of the button.                                                                               |
| `...restProps` | `HTMLButtonAttributes` | `-`               | Other attributes go to the `<button>`.                                                                           |

Data attributes:

- `data-tags-input-clear`: always present.
- `data-disabled`: there is nothing to remove, or the user cannot change the tags.
- `data-hovered`, `data-pressed`: the state of the pointer.
