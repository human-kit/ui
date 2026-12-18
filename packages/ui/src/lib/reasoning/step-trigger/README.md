# Reasoning StepTrigger

## API reference

### Reasoning.StepTrigger

Name: `Reasoning.StepTrigger`  
Description: The button that opens the detail of a step, or a block of `Reasoning.StepInput` or `Reasoning.StepOutput`. It is a `Collapsible.Trigger` of the closest step or block.

| Prop           | Type                        | Default     | Description                                                                                 |
| -------------- | --------------------------- | ----------- | ------------------------------------------------------------------------------------------- |
| `children`     | `Snippet`                   | `undefined` | The content of the button.                                                                  |
| `class`        | `string`                    | `undefined` | The CSS class names of the element.                                                         |
| `element`      | `HTMLButtonElement \| null` | `undefined` | The button. Use `bind:element` to read it.                                                  |
| `...restProps` | `HTMLButtonAttributes`      | `-`         | Other attributes go to the `<button>`. `type`, `aria-expanded` and `aria-controls` are set. |

Data attributes:

- `data-reasoning-step-trigger`: always present.
- `data-open`: present while the detail is open.
