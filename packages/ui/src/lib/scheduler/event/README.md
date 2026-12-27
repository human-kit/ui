# Scheduler Event

## API reference

### Scheduler.Event

Name: `Scheduler.Event`  
Description: One event. Put it in the `event` snippet of the root.

| Prop           | Type              | Default                  | Description                                 |
| -------------- | ----------------- | ------------------------ | ------------------------------------------- |
| `item`         | `SchedulerItem`   | `-`                      | The item from the snippet.                  |
| `children`     | `Snippet`         | `the title and the time` | The content.                                |
| `class`        | `string`          | `undefined`              | The CSS class names.                        |
| `...restProps` | `HTML attributes` | `-`                      | The other attributes go to the div element. |

It shows `data-view`, `data-bar`, `data-editable`, `data-resizable`, `data-disabled`, `data-dragging`, `data-preview`, `data-invalid`, `data-pending`, `data-dropped`, `data-handles-active`, `data-pressed`, `data-continues-before`, `data-continues-after`, `data-focused` and `data-focus-visible`.
