# Scheduler Time Grid

## API reference

### Scheduler.TimeGrid

Name: `Scheduler.TimeGrid`  
Description: The day view and the week view. It draws nothing in the other views.

| Prop             | Type                           | Default     | Description                                        |
| ---------------- | ------------------------------ | ----------- | -------------------------------------------------- |
| `hideAllDay`     | `boolean`                      | `false`     | Hides the row of the events that take full days.   |
| `scrollTime`     | `string`                       | `'08:00'`   | The time at the top when the view opens.           |
| `columnHeader`   | `Snippet<[SchedulerColumn]>`   | `the day`   | The header of a column.                            |
| `resourceHeader` | `Snippet<[SchedulerResource]>` | `the title` | The header of a resource.                          |
| `timeLabel`      | `Snippet<[string]>`            | `the hour`  | The label of an hour.                              |
| `allDayLabel`    | `Snippet`                      | `the name`  | The label of the all-day row.                      |
| `nowLabel`       | `boolean \| Snippet<[string]>` | `false`     | Shows the current time on the column of the hours. |
| `class`          | `string`                       | `undefined` | The CSS class names.                               |
| `element`        | `HTMLDivElement \| null`       | `null`      | A bindable reference to the element.               |
| `...restProps`   | `HTML attributes`              | `-`         | The other attributes go to the div element.        |

A column shows `data-today` and `data-weekend`. A line shows `data-hour`. A range shows `data-blocked`. The hour of a clock change shows `data-scheduler-clock-change` (`gap` or `repeat`).

An event in a column of hours has these CSS variables: `--scheduler-event-column` (from `0`), `--scheduler-event-columns` and `--scheduler-event-span`. Its class can set `--scheduler-event-inset` and `--scheduler-event-width`. A `z-index` of an event applies only in its day: the header and the hours stay over it.

The grid sets `--scheduler-header-height`: the height of the box that stays at the top. The page of a server does not have it, thus give a fallback in your `var()`. With `onCreate`, the empty slot under a mouse or a pen shows `data-scheduler-hover`.
