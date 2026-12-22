# Stepper Item

## API reference

### Stepper.Item

Name: `Stepper.Item`
Description: One step of the list.

| Prop       | Type                                              | Default     | Description                                                                                          |
| ---------- | ------------------------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------- |
| `value`    | `string \| number`                                | required    | The value of the step. `Stepper.Content` has the same one.                                           |
| `disabled` | `boolean`                                         | `false`     | The user cannot go to the step, and `Stepper.Next` goes past it.                                     |
| `optional` | `boolean`                                         | `false`     | The user can go past the step.                                                                       |
| `invalid`  | `boolean`                                         | `false`     | Marks the step as not correct, for example after an answer of the server.                            |
| `validate` | `({ signal }) => boolean \| string \| Promise<…>` | `undefined` | The check of the step before the user goes forward. Return `false` or a message to stay in the step. |
| `children` | `Snippet<[{ index, state, isInvalid }]>`          | `undefined` | The parts of the step.                                                                               |
| `class`    | `string`                                          | `undefined` | The CSS class names of the element.                                                                  |
| `element`  | `HTMLLIElement \| null`                           | `null`      | A bindable reference to the element.                                                                 |

Data attributes: `data-stepper-item`, `data-orientation`, `data-state` (`upcoming`, `current`, `completed`), `data-completed`, `data-invalid`, `data-optional`, `data-disabled`, `data-pending`.
