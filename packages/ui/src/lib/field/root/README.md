# Field Root

## API reference

### Field.Root

Name: `Field.Root`  
Description: One value of a form: its control, its label, its description and its error. It makes a div.

| Prop           | Type                                                                                               | Default     | Description                                                                   |
| -------------- | -------------------------------------------------------------------------------------------------- | ----------- | ----------------------------------------------------------------------------- |
| `name`         | `string`                                                                                           | `undefined` | The name of the value in the form. The control takes it.                      |
| `id`           | `string`                                                                                           | `generated` | The id of the control. The other parts get theirs from it.                    |
| `error`        | `string \| readonly string[] \| null`                                                              | `undefined` | An error that your code holds. It replaces the errors of the form.            |
| `invalid`      | `boolean`                                                                                          | `false`     | Marks the value as not valid when there is no message to show.                |
| `required`     | `boolean`                                                                                          | `false`     | The control must have a value.                                                |
| `disabled`     | `boolean`                                                                                          | `false`     | Disables the control. The form does not validate the field.                   |
| `validate`     | `(value: unknown, signal: AbortSignal) => FieldValidationResult \| Promise<FieldValidationResult>` | `undefined` | Checks the value in a form. It returns a message when the value is not valid. |
| `messages`     | `Partial<Record<FieldConstraint, string>>`                                                         | `undefined` | Your messages for the native constraints.                                     |
| `children`     | `Snippet`                                                                                          | `undefined` | The parts and the control.                                                    |
| `class`        | `string`                                                                                           | `undefined` | The CSS class names of the element.                                           |
| `element`      | `HTMLDivElement \| null`                                                                           | `null`      | A bindable reference to the element.                                          |
| `...restProps` | `HTMLAttributes<HTMLDivElement>`                                                                   | `-`         | The other attributes go to the element.                                       |

It shows `data-field-root`, `data-invalid`, `data-required`, `data-disabled`, `data-touched` (the user was in the field) and `data-dirty` (the user changed the value).

### Context utilities

`getFieldContext()` gives the state of the field around a part of your own: `id`, `name`, `errors`, `invalid`, `required`, `disabled`, `touched` and `dirty`.
