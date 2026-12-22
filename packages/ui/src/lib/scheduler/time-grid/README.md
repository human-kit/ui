# Scheduler Time Grid

## API reference

### Scheduler.TimeGrid

Name: `Scheduler.TimeGrid`  
Description: The day view and the week view. It draws nothing in the other views.

| Prop                  | Type                           | Default     | Description                                              |
| --------------------- | ------------------------------ | ----------- | -------------------------------------------------------- |
| `hideAllDay`          | `boolean`                      | `false`     | Hides the row of the events that take full days.         |
| `scrollTime`          | `string`                       | `'08:00'`   | The time at the top when the view opens.                 |
| `columnHeader`        | `Snippet<[SchedulerColumn]>`   | `the day`   | The header of a column.                                  |
| `resourceHeader`      | `Snippet<[SchedulerResource]>` | `the title` | The header of a resource.                                |
| `timeLabel`           | `Snippet<[string]>`            | `the hour`  | The label of an hour.                                    |
| `allDayLabel`         | `Snippet`                      | `the name`  | The label of the all-day row.                            |
| `headerClass`         | `string`                       | `undefined` | The class names of the box that stays at the top.        |
| `columnHeaderClass`   | `string`                       | `undefined` | The class names of the header of a column.               |
| `resourceHeaderClass` | `string`                       | `undefined` | The class names of the header of a resource.             |
| `allDayClass`         | `string`                       | `undefined` | The class names of a day of the all-day row.             |
| `timeLabelClass`      | `string`                       | `undefined` | The class names of the label of an hour.                 |
| `slotClass`           | `string`                       | `undefined` | The class names of a line of the grid.                   |
| `columnClass`         | `string`                       | `undefined` | The class names of a column.                             |
| `rangeClass`          | `string`                       | `undefined` | The class names of a range.                              |
| `nowClass`            | `string`                       | `undefined` | The class names of the line of the current time.         |
| `selectionClass`      | `string`                       | `undefined` | The class names of the empty time that the user selects. |
| `class`               | `string`                       | `undefined` | The CSS class names.                                     |
| `element`             | `HTMLDivElement \| null`       | `null`      | A bindable reference to the element.                     |
| `...restProps`        | `HTML attributes`              | `-`         | The other attributes go to the div element.              |

A column shows `data-today` and `data-weekend`. A line shows `data-hour`. A range shows `data-blocked`. The hour of a clock change shows `data-scheduler-clock-change` (`gap` or `repeat`).
