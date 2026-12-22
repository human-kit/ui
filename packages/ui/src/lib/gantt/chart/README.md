# Gantt Chart

## API reference

### Gantt.Chart

Name: `Gantt.Chart`  
Description: The names, the time scale, the bars and the dependencies.

| Prop           | Type                           | Default                 | Description                                 |
| -------------- | ------------------------------ | ----------------------- | ------------------------------------------- |
| `bar`          | `Snippet<[GanttItem]>`         | `a plain bar`           | The look of a bar.                          |
| `label`        | `Snippet<[GanttRowItem]>`      | `an icon and the title` | The name of a row.                          |
| `labelHeader`  | `Snippet`                      | `the word for a task`   | The header of the names.                    |
| `nowLabel`     | `boolean \| Snippet<[string]>` | `false`                 | Shows the current time on the time scale.   |
| `class`        | `string`                       | `undefined`             | The CSS class names.                        |
| `element`      | `HTMLDivElement \| null`       | `null`                  | A bindable reference to the element.        |
| `...restProps` | `HTML attributes`              | `-`                     | The other attributes go to the div element. |

A row shows `data-expandable` and `data-expanded`. A unit and a column show `data-today` and `data-weekend`. A line shows `data-broken`. A name shows `data-focused` and `data-focus-visible`.

`--gantt-row-height` and `--gantt-bar-height` set the two heights, and `--gantt-summary-height` sets the height of the bar of a group. The chart follows them when they change. The chart sets `--gantt-header-height`: the height of the box that stays at the top. The page of a server has the height of the time scale there, until the browser measures the box.
