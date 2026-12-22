# Gantt Chart

## API reference

### Gantt.Chart

Name: `Gantt.Chart`  
Description: The names, the time scale, the bars and the dependencies.

| Prop               | Type                      | Default                 | Description                                       |
| ------------------ | ------------------------- | ----------------------- | ------------------------------------------------- |
| `bar`              | `Snippet<[GanttItem]>`    | `a plain bar`           | The look of a bar.                                |
| `label`            | `Snippet<[GanttRowItem]>` | `an icon and the title` | The name of a row.                                |
| `labelHeader`      | `Snippet`                 | `the word for a task`   | The header of the names.                          |
| `headerClass`      | `string`                  | `undefined`             | The class names of the box that stays at the top. |
| `groupClass`       | `string`                  | `undefined`             | The class names of a unit of the row at the top.  |
| `unitClass`        | `string`                  | `undefined`             | The class names of a unit of the scale.           |
| `labelHeaderClass` | `string`                  | `undefined`             | The class names of the header of the names.       |
| `rowClass`         | `string`                  | `undefined`             | The class names of a row.                         |
| `labelClass`       | `string`                  | `undefined`             | The class names of the name of a row.             |
| `columnClass`      | `string`                  | `undefined`             | The class names of a column behind the bars.      |
| `linkClass`        | `string`                  | `undefined`             | The class names of a line between two tasks.      |
| `nowClass`         | `string`                  | `undefined`             | The class names of the line of the current time.  |
| `class`            | `string`                  | `undefined`             | The CSS class names.                              |
| `element`          | `HTMLDivElement \| null`  | `null`                  | A bindable reference to the element.              |
| `...restProps`     | `HTML attributes`         | `-`                     | The other attributes go to the div element.       |

A row shows `data-expandable` and `data-expanded`. A unit and a column show `data-today` and `data-weekend`. A line shows `data-broken`. A name shows `data-focused` and `data-focus-visible`.
