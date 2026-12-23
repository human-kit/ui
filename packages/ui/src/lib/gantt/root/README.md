# Gantt Root

## API reference

### Gantt.Root

Name: `Gantt.Root`  
Description: The tasks, the zoom and the changes of the chart. The buttons and the chart go in it.

| Prop                   | Type                                                          | Default                   | Description                                              |
| ---------------------- | ------------------------------------------------------------- | ------------------------- | -------------------------------------------------------- |
| `tasks`                | `GanttTask[]`                                                 | `[]`                      | The tasks. You can bind them.                            |
| `controlledTasks`      | `boolean`                                                     | `false`                   | The component writes nothing in `tasks`.                 |
| `rows`                 | `GanttRow[]`                                                  | `undefined`               | The rows, for many tasks in one row.                     |
| `dependencies`         | `GanttDependency[]`                                           | `undefined`               | The lines between the tasks.                             |
| `scale`                | `'hour' \| 'day' \| 'week' \| 'month' \| 'quarter' \| 'year'` | `'day'`                   | The unit of one column. You can bind it.                 |
| `scales`               | `GanttScale[]`                                                | `all of them`             | The zooms that the buttons go through.                   |
| `unitWidth`            | `number`                                                      | `by the scale`            | The pixels of one unit.                                  |
| `timeZone`             | `string`                                                      | `the zone of the browser` | The time zone of the screen.                             |
| `firstDayOfWeek`       | `CalendarFirstDayOfWeek`                                      | `from the locale`         | The first day of the week.                               |
| `start`                | `string`                                                      | `from the tasks`          | The first date of the chart.                             |
| `end`                  | `string`                                                      | `from the tasks`          | The last date of the chart.                              |
| `defaultDate`          | `string`                                                      | `today or the first task` | The date at the side when the chart opens.               |
| `expandedKeys`         | `Iterable<GanttKey>`                                          | `all of the groups`       | The open groups. You can bind them.                      |
| `snapMinutes`          | `number`                                                      | `by the scale`            | The minutes of one step of a task with a time.           |
| `readonly`             | `boolean`                                                     | `false`                   | The user cannot change the tasks.                        |
| `classes`              | `GanttClasses`                                                | `undefined`               | The class names of the elements in the chart.            |
| `canChange`            | `(change) => boolean`                                         | `undefined`               | Says whether a place is good during a drag.              |
| `onTaskChange`         | `(change) => void \| boolean \| Promise`                      | `undefined`               | Called for a move or a resize. It can refuse the change. |
| `onTaskPress`          | `(task, details) => void`                                     | `undefined`               | Called when the user presses a task.                     |
| `onScaleChange`        | `(scale) => void`                                             | `undefined`               | Called when a button changes the zoom.                   |
| `onExpandedKeysChange` | `(keys) => void`                                              | `undefined`               | Called when a group opens or closes.                     |
| `class`                | `string`                                                      | `undefined`               | The CSS class names.                                     |
| `element`              | `HTMLDivElement \| null`                                      | `null`                    | A bindable reference to the element.                     |
| `...restProps`         | `HTML attributes`                                             | `-`                       | The other attributes go to the div element.              |

It shows `data-gantt-root`, `data-scale`, `data-readonly` and `data-dragging` (`move` or `resize`).

`classes` has these keys:

| Key            | Element                                                                        |
| -------------- | ------------------------------------------------------------------------------ |
| `bar`          | Each bar, together with the class of `Gantt.Bar`.                              |
| `barTitle`     | The title in a bar without your own content.                                   |
| `resizeHandle` | The two edges that resize a bar. They exist while a mouse or a pen is over it. |
| `header`       | The box that stays at the top of the chart. Give it a background.              |
| `labelHeader`  | The header of the names. Give it a background.                                 |
| `axis`         | The time scale, with all of its units.                                         |
| `columnGroup`  | A unit of the row at the top, such as a month.                                 |
| `columnHeader` | A unit of the scale, such as a day.                                            |
| `row`          | A row.                                                                         |
| `label`        | The name of a row. It stays at the side. Give it a background.                 |
| `toggle`       | The icon of each group, together with the class of `Gantt.Toggle`.             |
| `column`       | A column behind the bars.                                                      |
| `link`         | A line between two tasks.                                                      |
| `now`          | The line of the current time.                                                  |
| `nowLabel`     | The label of the current time, with `nowLabel` of the chart.                   |
