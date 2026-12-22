# Stepper Trigger

## API reference

### Stepper.Trigger

Name: `Stepper.Trigger`
Description: The button that goes to its step. It is disabled while the user cannot open the step.

| Prop       | Type                        | Default     | Description                                               |
| ---------- | --------------------------- | ----------- | --------------------------------------------------------- |
| `children` | `Snippet`                   | `undefined` | The indicator, the title and the description of the step. |
| `class`    | `string`                    | `undefined` | The CSS class names of the button.                        |
| `element`  | `HTMLButtonElement \| null` | `null`      | A bindable reference to the button.                       |

Data attributes: `data-stepper-trigger`, `data-state`, `data-invalid`, and those of `Button.Root`, such as `data-hovered`, `data-pressed`, `data-focus-visible` and `data-disabled`.
