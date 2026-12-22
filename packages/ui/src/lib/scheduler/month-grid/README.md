# Scheduler Month Grid

## API reference

### Scheduler.MonthGrid

Name: `Scheduler.MonthGrid`  
Description: The month view. It draws nothing in the other views.

| Prop             | Type                     | Default      | Description                                        |
| ---------------- | ------------------------ | ------------ | -------------------------------------------------- |
| `maxEvents`      | `number`                 | `3`          | The events of a day before the "more" button.      |
| `dayLabel`       | `Snippet`                | `the number` | The number of a day.                               |
| `more`           | `Snippet<[number]>`      | `the count`  | The content of the "more" button.                  |
| `weekdayClass`   | `string`                 | `undefined`  | The class names of a day of the week.              |
| `dayClass`       | `string`                 | `undefined`  | The class names of a day.                          |
| `dayLabelClass`  | `string`                 | `undefined`  | The class names of the number of a day.            |
| `moreClass`      | `string`                 | `undefined`  | The class names of the "more" button.              |
| `selectionClass` | `string`                 | `undefined`  | The class names of the days that the user selects. |
| `class`          | `string`                 | `undefined`  | The CSS class names.                               |
| `element`        | `HTMLDivElement \| null` | `null`       | A bindable reference to the element.               |
| `...restProps`   | `HTML attributes`        | `-`          | The other attributes go to the div element.        |

A day shows `data-today`, `data-current`, `data-weekend`, `data-outside-month`, `data-focused` and `data-focus-visible`.
