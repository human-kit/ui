# Scheduler Heading

## API reference

### Scheduler.Heading

Name: `Scheduler.Heading`  
Description: The dates on the screen, in an `h2` with `aria-live="polite"`.

| Prop           | Type                                                         | Default     | Description                                                                       |
| -------------- | ------------------------------------------------------------ | ----------- | --------------------------------------------------------------------------------- |
| `format`       | `Partial<Record<SchedulerView, Intl.DateTimeFormatOptions>>` | `undefined` | How to write the dates, for each view. A view with no value uses its own default. |
| `class`        | `string`                                                     | `undefined` | The CSS class names.                                                              |
| `...restProps` | `HTML attributes`                                            | `-`         | The other attributes go to the heading element.                                   |

It shows `data-scheduler-heading`.
