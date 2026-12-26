# Field Description

## API reference

### Field.Description

Name: `Field.Description`  
Description: A hint for the control. The error takes its place.

| Prop           | Type                             | Default     | Description                                           |
| -------------- | -------------------------------- | ----------- | ----------------------------------------------------- |
| `persistent`   | `boolean`                        | `false`     | Keeps the description while the field shows an error. |
| `children`     | `Snippet`                        | `undefined` | The text.                                             |
| `class`        | `string`                         | `undefined` | The CSS class names of the element.                   |
| `element`      | `HTMLDivElement \| null`         | `null`      | A bindable reference to the element.                  |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`         | The other attributes go to the element.               |

It shows `data-field-description`, `data-invalid`, `data-required` and `data-disabled`.
