# Scheduler Trigger Today

## API reference

### Scheduler.TriggerToday

Name: `Scheduler.TriggerToday`  
Description: A button that goes to today, in the time zone of the scheduler.

| Prop           | Type              | Default     | Description                                    |
| -------------- | ----------------- | ----------- | ---------------------------------------------- |
| `children`     | `Snippet`         | `the name`  | The content of the button.                     |
| `class`        | `string`          | `undefined` | The CSS class names.                           |
| `...restProps` | `HTML attributes` | `-`         | The other attributes go to the button element. |

It shows the attributes of `Button.Root`, and `data-current` when today is on the screen.
