# Meter Track

## API reference

### Meter.Track

Name: `Meter.Track`  
Description: The full range. It is `position: relative` with `overflow: hidden`.

| Prop           | Type                             | Default     | Description                         |
| -------------- | -------------------------------- | ----------- | ----------------------------------- |
| `children`     | `Snippet`                        | `undefined` | The indicator, or the segments.     |
| `class`        | `string`                         | `undefined` | The CSS class names of the element. |
| `style`        | `string`                         | `undefined` | The inline style of the element.    |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | -           | Other attributes go to the element. |

Data attributes:

- `data-meter-track`: always present.
- `data-orientation`: `horizontal` or `vertical`.
- `data-status`: `optimum`, `suboptimum` or `critical`. It is absent without `low`, `high` and `optimum`.
