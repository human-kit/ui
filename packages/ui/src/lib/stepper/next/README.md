# Stepper Next

## API reference

### Stepper.Next

Name: `Stepper.Next`
Description: Checks the step and goes to the next one. In the last step, it completes the stepper and submits the form around it.

| Prop       | Type                        | Default            | Description                                                                                |
| ---------- | --------------------------- | ------------------ | ------------------------------------------------------------------------------------------ |
| `children` | `Snippet<[{ isLast }]>`     | `Next` or `Finish` | The content. The default is in the language of `LocaleProvider`, or in English without it. |
| `disabled` | `boolean`                   | `false`            | Disables the button.                                                                       |
| `class`    | `string`                    | `undefined`        | The CSS class names of the button.                                                         |
| `element`  | `HTMLButtonElement \| null` | `null`             | A bindable reference to the button.                                                        |

Data attributes: `data-stepper-next`, `data-last`, `data-pending`, and those of `Button.Root`.
