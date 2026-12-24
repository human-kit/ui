# Calendar YearGrid

## API reference

### Calendar.YearGrid

Name: `Calendar.YearGrid`  
Description: Year view of the calendar: one list of years that the user scrolls. The part has content only while `view` is `'years'`.

| Prop           | Type                             | Default     | Description                                                                          |
| -------------- | -------------------------------- | ----------- | ------------------------------------------------------------------------------------ |
| `columns`      | `number`                         | `4`         | The number of years in a row.                                                        |
| `cellClass`    | `string`                         | `''`        | CSS class names of each year cell.                                                   |
| `children`     | `Snippet<[CalendarYearItem]>`    | `undefined` | Optional content of a year cell. The default content is the year in the locale.      |
| `class`        | `string`                         | `''`        | CSS class names of the scroll container. Give it a height, so that the list scrolls. |
| `element`      | `HTMLDivElement \| null`         | `bindable`  | Reference to the scroll container.                                                   |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`         | Additional attributes forwarded to the scroll container.                             |

### Notes

Name: Range of years  
Description: `minValue` and `maxValue` set the ends. With no bounds, the list goes from 100 years before today to 20 years after today. With `maxValue` only, it starts 120 years before the year of `maxValue`. With `minValue` only, it ends 20 years after today. It always includes the visible year and the selected year.

Name: Scroll attributes  
Description: The container has `data-overflow-start` while rows are out of view before the first row in view. It has `data-overflow-end` while rows are out of view after the last row in view. Use them for an edge fade.

Name: Cell attributes  
Description: A cell has `data-year`, `data-current` (the visible year), `data-selected`, `data-today`, `data-disabled`, `data-hovered`, `data-pressed`, `data-focused`, and `data-focus-visible`. A cell for today has `aria-current="date"`. A year that the bounds exclude is disabled.

Name: Keyboard  
Description: The arrow keys move by one year or by one row. `Home` and `End` go to the ends of the row. With `Control`, they go to the ends of the list. `PageUp` and `PageDown` move by the rows in view. `Enter` and `Space` pick a year. `Escape` goes back to the days. A key that stays down picks nothing.

```svelte
<Calendar.YearGrid class="h-full" cellClass="h-10 data-selected:bg-black" />
```
