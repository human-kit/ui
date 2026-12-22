# Scheduler Agenda

## API reference

### Scheduler.Agenda

Name: `Scheduler.Agenda`  
Description: The agenda view: a list of the days with an event. It draws nothing in the other views.

| Prop             | Type                     | Default        | Description                                 |
| ---------------- | ------------------------ | -------------- | ------------------------------------------- |
| `empty`          | `Snippet`                | `a short text` | The content for dates with no event.        |
| `dayHeader`      | `Snippet`                | `the day`      | The header of a day.                        |
| `dayClass`       | `string`                 | `undefined`    | The class names of a day.                   |
| `dayHeaderClass` | `string`                 | `undefined`    | The class names of the header of a day.     |
| `class`          | `string`                 | `undefined`    | The CSS class names.                        |
| `element`        | `HTMLDivElement \| null` | `null`         | A bindable reference to the element.        |
| `...restProps`   | `HTML attributes`        | `-`            | The other attributes go to the div element. |

A day shows `data-scheduler-agenda-day` and `data-today`.
