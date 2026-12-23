# Stepper List

## API reference

### Stepper.List

Name: `Stepper.List`
Description: The list of the steps.

| Prop         | Type                       | Default     | Description                                                                                                    |
| ------------ | -------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------- |
| `children`   | `Snippet`                  | `undefined` | The `Stepper.Item` parts.                                                                                      |
| `aria-label` | `string`                   | `'Steps'`   | The accessible name of the list. The default is in the language of `LocaleProvider`, or in English without it. |
| `class`      | `string`                   | `undefined` | The CSS class names of the element.                                                                            |
| `element`    | `HTMLOListElement \| null` | `null`      | A bindable reference to the element.                                                                           |

Data attributes: `data-stepper-list`, `data-orientation`.
