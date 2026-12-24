# Meter Indicator

## API reference

### Meter.Indicator

Name: `Meter.Indicator`  
Description: The part of the range from `min` to the value. It sizes itself.

| Prop           | Type                             | Default     | Description                         |
| -------------- | -------------------------------- | ----------- | ----------------------------------- |
| `children`     | `Snippet`                        | `undefined` | Content inside the indicator.       |
| `class`        | `string`                         | `undefined` | The CSS class names of the element. |
| `style`        | `string`                         | `undefined` | The inline style of the element.    |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | -           | Other attributes go to the element. |

Data attributes:

- `data-meter-indicator`: always present.
- `data-orientation`: `horizontal` or `vertical`.
- `data-status`: `optimum`, `suboptimum` or `critical`. It is absent without `low`, `high` and `optimum`.
