# Gantt Bar

## API reference

### Gantt.Bar

Name: `Gantt.Bar`  
Description: One task. Put it in the `bar` snippet of the chart.

| Prop           | Type              | Default     | Description                                 |
| -------------- | ----------------- | ----------- | ------------------------------------------- |
| `item`         | `GanttItem`       | `-`         | The item from the snippet.                  |
| `children`     | `Snippet`         | `the title` | The content.                                |
| `class`        | `string`          | `undefined` | The CSS class names.                        |
| `...restProps` | `HTML attributes` | `-`         | The other attributes go to the div element. |

It shows `data-milestone`, `data-summary`, `data-complete`, `data-editable`, `data-resizable`, `data-handles-active`, `data-pressed`, `data-disabled`, `data-dragging`, `data-preview`, `data-invalid`, `data-pending`, `data-dropped`, `data-focused` and `data-focus-visible`.
