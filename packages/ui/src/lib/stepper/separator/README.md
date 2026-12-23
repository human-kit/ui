# Stepper Separator

## API reference

### Stepper.Separator

Name: `Stepper.Separator`
Description: The line from its step to the next one. A screen reader ignores it.

| Prop    | Type     | Default     | Description                         |
| ------- | -------- | ----------- | ----------------------------------- |
| `class` | `string` | `undefined` | The CSS class names of the element. |

Data attributes: `data-stepper-separator`, `data-orientation`, `data-state` (`completed` when the user is after its step, or `upcoming`; with `linear={false}`, `completed` when its step is).
