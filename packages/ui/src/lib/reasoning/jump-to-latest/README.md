# Reasoning JumpToLatest

## API reference

### Reasoning.JumpToLatest

Name: `Reasoning.JumpToLatest`  
Description: A button that scrolls the content to the end of the text. It is in the page only while the user is away from the end.

| Prop           | Type                        | Default     | Description                                           |
| -------------- | --------------------------- | ----------- | ----------------------------------------------------- |
| `children`     | `Snippet`                   | `undefined` | The text of the button.                               |
| `class`        | `string`                    | `undefined` | The CSS class names of the element.                   |
| `element`      | `HTMLButtonElement \| null` | `undefined` | The button. Use `bind:element` to read it.            |
| `...restProps` | `HTMLButtonAttributes`      | `-`         | Other attributes go to the `<button>`. `type` is set. |

Data attributes:

- `data-reasoning-jump-to-latest`: always present.

When it goes and it has the focus, the focus goes to the content.
