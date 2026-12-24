# Calendar MonthGrid

## API reference

### Calendar.MonthGrid

Name: `Calendar.MonthGrid`  
Description: Month view of the calendar: the twelve months of one year. The part has content only while `view` is `'months'`.

| Prop           | Type                             | Default     | Description                                                              |
| -------------- | -------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `columns`      | `number`                         | `3`         | The number of months in a row.                                           |
| `monthStyle`   | `'narrow' \| 'short' \| 'long'`  | `'short'`   | The style of the month names.                                            |
| `cellClass`    | `string`                         | `''`        | CSS class names of each month cell.                                      |
| `children`     | `Snippet<[CalendarMonthItem]>`   | `undefined` | Optional content of a month cell. The default content is the month name. |
| `class`        | `string`                         | `''`        | CSS class names of the container.                                        |
| `element`      | `HTMLDivElement \| null`         | `bindable`  | Reference to the container.                                              |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`         | Additional attributes forwarded to the container.                        |

### Notes

Name: Cell attributes  
Description: A cell has `data-month` (`YYYY-MM`), `data-current` (the month that the heading shows, in any year), `data-selected`, `data-today`, `data-disabled`, `data-hovered`, `data-pressed`, `data-focused`, and `data-focus-visible`. Its accessible name is the full month and year. A month that the bounds exclude is disabled.

Name: Keyboard  
Description: The arrow keys move by one month or by one row. `Home` and `End` go to the ends of the row. With `Control`, they go to January and December. They stop at the first month and at the last month in the bounds. `PageUp` and `PageDown` change the year. `Enter` and `Space` pick a month. `Escape` goes back to the days. A key that stays down picks nothing.

Name: A year that the bounds cut  
Description: If the bounds exclude the month with the focus, the focus goes to the nearest month in the bounds. The next full year has the first month again.

Name: Previous and next triggers  
Description: In the month view, `Calendar.TriggerPrevious` and `Calendar.TriggerNext` change the year.

```svelte
<Calendar.MonthGrid class="h-full" cellClass="h-12 data-selected:bg-black" />
```
