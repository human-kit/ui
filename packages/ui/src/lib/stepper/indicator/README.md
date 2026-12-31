# Stepper Indicator

## API reference

### Stepper.Indicator

Name: `Stepper.Indicator`
Description: The number or the icon of the step. A screen reader ignores it.

| Prop       | Type                                     | Default              | Description                                                                                      |
| ---------- | ---------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------ |
| `children` | `Snippet<[{ index, state, isInvalid }]>` | number, check or `!` | The content. The default is the number of the step, a check when completed, or `!` for an error. |
| `class`    | `string`                                 | `undefined`          | The CSS class names of the element.                                                              |

Data attributes: `data-stepper-indicator`, `data-state`, `data-invalid`, `data-pending`.
