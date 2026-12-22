# Meter Value

## API reference

### Meter.Value

Name: `Meter.Value`  
Description: The value as text, for the user. It is `aria-hidden`.

| Prop           | Type                              | Default     | Description                                 |
| -------------- | --------------------------------- | ----------- | ------------------------------------------- |
| `children`     | `Snippet<[MeterValueState]>`      | `undefined` | The content in place of the formatted text. |
| `class`        | `string`                          | `undefined` | The CSS class names of the element.         |
| `style`        | `string`                          | `undefined` | The inline style of the element.            |
| `...restProps` | `HTMLAttributes<HTMLSpanElement>` | -           | Other attributes go to the element.         |

Data attributes:

- `data-meter-value`: always present.
- `data-orientation`: `horizontal` or `vertical`.
- `data-status`: `optimum`, `suboptimum` or `critical`. It is absent without `low`, `high` and `optimum`.
