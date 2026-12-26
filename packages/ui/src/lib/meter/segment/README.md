# Meter Segment

## API reference

### Meter.Segment

Name: `Meter.Segment`  
Description: A piece of the track, from one value to another one. Your layout gives it its place.

| Prop           | Type                             | Default     | Description                            |
| -------------- | -------------------------------- | ----------- | -------------------------------------- |
| `from`         | `number`                         | -           | The value at the start of the segment. |
| `to`           | `number`                         | -           | The value at the end of the segment.   |
| `children`     | `Snippet`                        | `undefined` | Content inside the segment.            |
| `class`        | `string`                         | `undefined` | The CSS class names of the element.    |
| `style`        | `string`                         | `undefined` | The inline style of the element.       |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | -           | Other attributes go to the element.    |

Data attributes:

- `data-meter-segment`: always present.
- `data-orientation`: `horizontal` or `vertical`.
- `data-status`: `optimum`, `suboptimum` or `critical`. It is absent without `low`, `high` and `optimum`.
- `data-filled`: present when the value reaches `to`.
- `data-partial`: present while the value is between `from` and `to`.

CSS variables:

- `--meter-segment-percent`: the part of the segment that is filled, from `0%` to `100%`.
