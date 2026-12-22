# Meter Root

## API reference

### Meter.Root

Name: `Meter.Root`  
Description: A value in a known range. It is the `role="meter"` element, and it holds the numbers for the parts.

| Prop             | Type                                        | Default        | Description                                                           |
| ---------------- | ------------------------------------------- | -------------- | --------------------------------------------------------------------- |
| `value`          | `number`                                    | -              | The value. A value out of the range is held at the near end.          |
| `min`            | `number`                                    | `0`            | The start of the range.                                               |
| `max`            | `number`                                    | `100`          | The end of the range.                                                 |
| `low`            | `number`                                    | `min`          | The end of the low part of the range.                                 |
| `high`           | `number`                                    | `max`          | The start of the high part of the range.                              |
| `optimum`        | `number`                                    | the middle     | The best value. The part of the range that holds it is the best part. |
| `format`         | `Intl.NumberFormatOptions`                  | `undefined`    | The format of the value as text. The default is a percentage.         |
| `getValueText`   | `(formattedValue, value, status) => string` | `undefined`    | Makes the text that a screen reader gets.                             |
| `aria-valuetext` | `string`                                    | `undefined`    | The text that a screen reader gets. It wins over `getValueText`.      |
| `orientation`    | `'horizontal' \| 'vertical'`                | `'horizontal'` | The direction of the meter.                                           |
| `children`       | `Snippet`                                   | `undefined`    | The parts of the meter.                                               |
| `class`          | `string`                                    | `undefined`    | The CSS class names of the element.                                   |
| `style`          | `string`                                    | `undefined`    | The inline style of the element.                                      |
| `element`        | `HTMLDivElement \| null`                    | `undefined`    | The element. Use `bind:element` to read it.                           |
| `context`        | `MeterContext`                              | `undefined`    | The state. Use `bind:context` to read it.                             |
| `...restProps`   | `HTMLAttributes<HTMLDivElement>`            | -              | Other attributes go to the element.                                   |

Data attributes:

- `data-meter-root`: always present.
- `data-orientation`: `horizontal` or `vertical`.
- `data-status`: `optimum`, `suboptimum` or `critical`. It is absent without `low`, `high` and `optimum`.

CSS variables:

- `--meter-percent`: the position of the value in the range, from `0%` to `100%`. Every element in the root inherits it.
