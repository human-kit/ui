# Meter Label

## API reference

### Meter.Label

Name: `Meter.Label`  
Description: The name of the measurement. It gives its id to the meter as `aria-labelledby`.

| Prop           | Type                              | Default     | Description                         |
| -------------- | --------------------------------- | ----------- | ----------------------------------- |
| `children`     | `Snippet`                         | `undefined` | The name.                           |
| `id`           | `string`                          | generated   | The id of the label.                |
| `class`        | `string`                          | `undefined` | The CSS class names of the element. |
| `style`        | `string`                          | `undefined` | The inline style of the element.    |
| `...restProps` | `HTMLAttributes<HTMLSpanElement>` | -           | Other attributes go to the element. |

Data attributes:

- `data-meter-label`: always present.
- `data-orientation`: `horizontal` or `vertical`.
- `data-status`: `optimum`, `suboptimum` or `critical`. It is absent without `low`, `high` and `optimum`.
