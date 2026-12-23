# Stepper Previous

## API reference

### Stepper.Previous

Name: `Stepper.Previous`
Description: Goes to the step before, with no check. It is disabled in the first step.

| Prop       | Type                        | Default     | Description                                                                                |
| ---------- | --------------------------- | ----------- | ------------------------------------------------------------------------------------------ |
| `children` | `Snippet`                   | `Back`      | The content. The default is in the language of `LocaleProvider`, or in English without it. |
| `disabled` | `boolean`                   | `false`     | Disables the button.                                                                       |
| `class`    | `string`                    | `undefined` | The CSS class names of the button.                                                         |
| `element`  | `HTMLButtonElement \| null` | `null`      | A bindable reference to the button.                                                        |

Data attributes: `data-stepper-previous`, and those of `Button.Root`.
