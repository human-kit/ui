# Calendar ViewTrigger

## API reference

### Calendar.ViewTrigger

Name: `Calendar.ViewTrigger`  
Description: Button part that shows the heading of the calendar and changes the view. It has `aria-haspopup="grid"` and `aria-expanded`.

| Prop           | Type                               | Default     | Description                                                                                                                                                |
| -------------- | ---------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `target`       | `'month' \| 'year'`                | `undefined` | The month trigger shows the month and opens the months. The year trigger shows the year and opens the years. Without it, the trigger is the whole heading. |
| `children`     | `Snippet<[{ label, view, open }]>` | `undefined` | Optional trigger content. The default content is the text of the trigger.                                                                                  |
| `class`        | `string`                           | `''`        | The CSS class names of the trigger button.                                                                                                                 |
| `...restProps` | `HTMLButtonAttributes`             | `-`         | Additional button attributes forwarded to the trigger.                                                                                                     |

### Notes

Name: Press behavior  
Description: Without `target`, a press goes up one level: from the days or from the months to the years, and from the years to the days. With `target`, a press opens the view of the target, and a second press goes back to the days.

Name: Data attributes  
Description: `data-view` has the current view when it is not `days`. `data-open` is present while the trigger shows the view that it opens. The trigger also has the state attributes of `Button.Root`: `data-hovered`, `data-pressed`, `data-focused`, and `data-focus-visible`.

```svelte
<Calendar.ViewTrigger target="month" />
<Calendar.ViewTrigger target="year" />
```
