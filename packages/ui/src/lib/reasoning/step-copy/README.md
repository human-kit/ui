# Reasoning StepCopy

## API reference

### Reasoning.StepCopy

Name: `Reasoning.StepCopy`  
Description: A button that gives the text of its block to `onCopy`. The component does not write to the clipboard.

| Prop           | Type                        | Default     | Description                                           |
| -------------- | --------------------------- | ----------- | ----------------------------------------------------- |
| `children`     | `Snippet`                   | `undefined` | The text of the button.                               |
| `class`        | `string`                    | `undefined` | The CSS class names of the element.                   |
| `element`      | `HTMLButtonElement \| null` | `undefined` | The button. Use `bind:element` to read it.            |
| `...restProps` | `HTMLButtonAttributes`      | `-`         | Other attributes go to the `<button>`. `type` is set. |

Data attributes:

- `data-reasoning-step-copy`: always present.

Put it in `Reasoning.StepInput` or `Reasoning.StepOutput`, next to the trigger and not in it.
