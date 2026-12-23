# Stepper Content

## API reference

### Stepper.Content

Name: `Stepper.Content`
Description: The panel of a step.

| Prop         | Type                     | Default     | Description                                                                                                        |
| ------------ | ------------------------ | ----------- | ------------------------------------------------------------------------------------------------------------------ |
| `value`      | `string \| number`       | required    | The value of its step.                                                                                             |
| `forceMount` | `boolean`                | `false`     | Renders the panel from the start. The default renders it when the user goes to its step, and then keeps it hidden. |
| `children`   | `Snippet`                | `undefined` | The content of the step.                                                                                           |
| `class`      | `string`                 | `undefined` | The CSS class names of the element.                                                                                |
| `element`    | `HTMLDivElement \| null` | `null`      | A bindable reference to the element.                                                                               |

Data attributes: `data-stepper-content`, `data-state` (`current`, `hidden`), `data-starting-style`, `data-ending-style`, `data-entering`, `data-exiting`, `data-direction` (`next`, `previous`), `data-invalid`.
