# Field Label

## API reference

### Field.Label

Name: `Field.Label`  
Description: The name of the control. It makes a label. A press on it moves the focus to the control.

| Prop           | Type                       | Default     | Description                             |
| -------------- | -------------------------- | ----------- | --------------------------------------- |
| `children`     | `Snippet`                  | `undefined` | The text.                               |
| `class`        | `string`                   | `undefined` | The CSS class names of the element.     |
| `element`      | `HTMLLabelElement \| null` | `null`      | A bindable reference to the element.    |
| `...restProps` | `HTMLLabelAttributes`      | `-`         | The other attributes go to the element. |

It shows `data-field-label`, `data-invalid`, `data-required` and `data-disabled`.
