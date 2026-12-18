# Reasoning StepRetry

## API reference

### Reasoning.StepRetry

Name: `Reasoning.StepRetry`  
Description: A button that calls `onRetry` of its step. It is in the page only while the step has the `error` status.

| Prop           | Type                        | Default     | Description                                           |
| -------------- | --------------------------- | ----------- | ----------------------------------------------------- |
| `children`     | `Snippet`                   | `undefined` | The text of the button.                               |
| `class`        | `string`                    | `undefined` | The CSS class names of the element.                   |
| `element`      | `HTMLButtonElement \| null` | `undefined` | The button. Use `bind:element` to read it.            |
| `...restProps` | `HTMLButtonAttributes`      | `-`         | Other attributes go to the `<button>`. `type` is set. |

Data attributes:

- `data-reasoning-step-retry`: always present.
- `data-status`: the status of the step.

When it goes and it has the focus, the focus goes to the trigger of the step, or to the content.
