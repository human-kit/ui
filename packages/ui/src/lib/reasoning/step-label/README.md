# Reasoning StepLabel

## API reference

### Reasoning.StepLabel

Name: `Reasoning.StepLabel`  
Description: The label of a step. It is a `Shimmer.Text` that is active while the step runs.

| Prop           | Type                              | Default     | Description                                       |
| -------------- | --------------------------------- | ----------- | ------------------------------------------------- |
| `children`     | `Snippet`                         | `undefined` | The content in place of the `label` of the step.  |
| `class`        | `string`                          | `undefined` | The CSS class names of the element.               |
| `element`      | `HTMLSpanElement \| null`         | `undefined` | The label element. Use `bind:element` to read it. |
| `...restProps` | `HTMLAttributes<HTMLSpanElement>` | `-`         | Other attributes go to the `<span>`.              |

Data attributes:

- `data-reasoning-step-label`: always present.
- `data-status`: the status of the step.
- `data-active`: present while the step runs.
- `data-settled`: present while the step does not run.
- `data-reduced-motion`: present when the user asks for less motion.
- `data-text`: the text of the label.
