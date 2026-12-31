# Gantt Toggle

## API reference

### Gantt.Toggle

Name: `Gantt.Toggle`  
Description: The icon that opens and closes a group with the pointer. In a row that is not a group, it only takes its place.

| Prop           | Type              | Default      | Description                                  |
| -------------- | ----------------- | ------------ | -------------------------------------------- |
| `row`          | `GanttRowItem`    | `-`          | The row from the `label` snippet.            |
| `children`     | `Snippet`         | `a triangle` | The icon.                                    |
| `class`        | `string`          | `undefined`  | The CSS class names.                         |
| `...restProps` | `HTML attributes` | `-`          | The other attributes go to the span element. |

It shows `data-gantt-toggle` and `data-expanded`.
