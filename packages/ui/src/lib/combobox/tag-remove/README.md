# ComboBox Tag Remove

## API reference

### ComboBox.TagRemove

Name: `ComboBox.TagRemove`  
Description: Remove action button for a selected tag.

| Prop           | Type                   | Default     | Description                                                     |
| -------------- | ---------------------- | ----------- | --------------------------------------------------------------- |
| `children`     | `Snippet`              | `X icon`    | Custom button content.                                          |
| `class`        | `string`               | `undefined` | The CSS class names of the remove button.                       |
| `...restProps` | `HTMLButtonAttributes` | `-`         | Additional button attributes, excluding reserved trigger props. |

## Usage guidelines

- The button is not in the page while the `ComboBox` is disabled or read-only.
- A phone browser can move a tap on the tag to the button. The button does not remove the tag then, because the finger was not on it.
