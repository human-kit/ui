---
title: Calendar
description: A composable calendar with single-date and range selection, keyboard grid navigation, unavailable dates, and locale-aware rendering.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Range from './demos/range.svelte';
	import rangeSource from './demos/range.svelte?highlight';
	import Locale from './demos/locale.svelte';
	import localeSource from './demos/locale.svelte?highlight';
	import BirthDate from './demos/birth-date.svelte';
	import birthDateSource from './demos/birth-date.svelte?highlight';
	import api from './api.json';
</script>

# Calendar

This is a calendar that you assemble from parts. The user can select one date or a range of dates, in the ISO format `YYYY-MM-DD`. The keyboard operates the grid. You can control the state, or you can let the component control it.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

`Calendar.Root` is the container with the state. The triggers and the heading move the calendar from one month to the next month. `Calendar.Grid` makes one month as an accessible grid of header cells and body cells.

```svelte
<script>
	import { Calendar, LocaleProvider } from '@human-kit/ui';
</script>

<LocaleProvider locale="es-ES">
	<Calendar.Root>
		<Calendar.TriggerPrevious />
		<Calendar.Heading />
		<Calendar.TriggerNext />
		<Calendar.Grid weekdayStyle="narrow">
			<Calendar.GridHeader />
			<Calendar.GridBody />
		</Calendar.Grid>
	</Calendar.Root>
</LocaleProvider>
```

## Month and year

By default, the user moves from one month to the next with the triggers. To reach a year far away, such as a birth date, add the view parts. They are optional. A calendar that does not use them looks and works the same as before.

The heading becomes a button that changes the view of the same calendar. The user selects a year, then a month, and the calendar shows the days of that month.

<Demo source={birthDateSource}><BirthDate /></Demo>

```svelte
<Calendar.Root bind:value maxValue={today}>
	<Calendar.TriggerPrevious />
	<Calendar.ViewTrigger target="month" />
	<Calendar.ViewTrigger target="year" />
	<Calendar.TriggerNext />
	<div class="h-80">
		<Calendar.Grid>
			<Calendar.GridHeader />
			<Calendar.GridBody />
		</Calendar.Grid>
		<Calendar.YearGrid class="h-full" />
		<Calendar.MonthGrid class="h-full" />
	</div>
</Calendar.Root>
```

Each part shows itself only in its own view, so you do not write an `{#if}`. `Calendar.Grid` shows the days. `Calendar.YearGrid` shows one list of years that the user scrolls. `Calendar.MonthGrid` shows the twelve months of one year. Each cell has default content. Use the `children` snippet of a grid to replace it.

### The path

The path is: days, years, months, days. A press on a year opens the months of that year. A press on a month shows the days of that month.

- A press on a year or on a month moves the visible month and the focused day. It never changes the value, and it never closes a picker around the calendar.
- The focused day keeps its number. When the new month is shorter, the focused day moves to the last day of the month. The bounds also limit it.
- When `visibleMonths` is more than 1, the month that the user selects is the first visible month.
- The calendar starts in the day view each time that it mounts. Thus a `DatePicker` that closes and opens again shows the days.

### One trigger or two

Use `target="month"` and `target="year"` to make two triggers. The month trigger opens the months of the visible year. The year trigger opens the years. A user who wants only another month of the same year does not go through the year step. Without `target`, `Calendar.ViewTrigger` is the whole heading: it shows the month and the year, and a press goes up one level.

The table shows the presses that it takes to reach the days of the new month, from the days of December 2026.

| Task | One trigger | Two triggers |
| --- | --- | --- |
| Another month of the same year | 3 | 2 |
| Another year, the same month | 3 | 3 |
| A birth date: a year, then a month | 3 | 3 |

### Previous and next

The previous trigger and the next trigger follow the view. In the month view, they move the year, and their labels say so. In the year view, they are disabled: the user scrolls the list, or uses `PageUp` and `PageDown`.

### The list of years

`minValue` and `maxValue` set the first year and the last year. A year that the bounds exclude is disabled. When a bound is missing, the list takes a default for that end:

- With no bounds, the list goes from 100 years before today to 20 years after today.
- With `maxValue` only, the list starts 120 years before the year of `maxValue`. The last year is the year of `maxValue`.
- With `minValue` only, the list goes from the year of `minValue` to 20 years after today.

The list always includes the visible year and the year of the selected date. It opens with the current year in the middle, in the first frame. A year at an end of the list stays at that end, as in the birth date demo. The list is not virtual: each year is one cell, and the open is fast.

A list that fits its height exactly does not show that it scrolls. The container has `data-overflow-start` while rows are out of view before the rows in view, and `data-overflow-end` while rows are out of view after them. The demo uses them for an edge fade.

### Marks on the cells

A year cell and a month cell have three separate marks. `data-selected` marks the year or the month of the selected date. `data-current` marks the year or the month that the heading shows. `data-today` marks today. In the month view, `data-current` marks the same month in every year, also after the user selects another year. Give each mark its own style, as in the demo: a filled cell, an outline, and an underline. Then the user can tell them apart in the light theme and in the dark theme.

A cell also has `data-hovered` and `data-pressed`. Use them and not `:hover`: after a key, a pointer at rest shows no hover, and a finger leaves none.

### Size and motion

The three views must have the same size, so that a popover does not move. The library cannot know the size of your cells, so put the parts in one element with a fixed height, as in the demo. The root has `data-view` in the month view and in the year view. Use it, or the `data-view` of a trigger, to change the style of the other parts.

A short fade between the views is only CSS, on the mount of each part. The demo uses a 150 ms fade of the opacity. The input never waits for it. A key shows the view at once: the cell with the focus has `data-focus-visible`, and the demo removes the fade then.

## Range selection

Set `selectionMode="range"` to select a `{ start, end }` pair. The first click starts the range. While the pointer moves, the calendar shows the range. The second click completes the range. If the user selects the two dates in the opposite sequence, the component corrects them. The `isDateUnavailable` prop makes specified days unavailable — in this example, the weekend days. After the first click, the calendar also disables each day that would put an unavailable day inside the range. For example, after a click on a Monday, the days after the next weekend are disabled. The user cannot select a disabled day with the pointer or with the keyboard.

The calendar opens on the month of the value. With no value, it opens on today. Sometimes today is outside `minValue` and `maxValue`. Then the calendar opens on the nearest day that the limits permit. The first month always has a day to select.

<Demo source={rangeSource}><Range /></Demo>

## Locale

Put the calendar in a `LocaleProvider` to localize the month heading, the weekday names, and the first day of the week. Use `firstDayOfWeek` on `Calendar.Root` to replace the default of the locale. Use `weekdayStyle` on `Calendar.Grid` to select narrow, short, or long weekday names. The months and the days are of the Gregorian calendar in each locale, as the value is.

<Demo source={localeSource}><Locale /></Demo>

## Usage guidelines

- Use `Calendar.Root` as the container with the state. The `selectionMode` prop accepts `'single'` (the default) and `'range'`.
- When your own code controls the state, use `value` with `onChange`. When the component controls the state, use `defaultValue`. The single mode uses `YYYY-MM-DD`. The range mode uses `{ start?, end? }`.
- The `visibleMonths` prop sets the number of the months in the calendar, and it changes how the triggers move between the months.
- The `showOutsideDays` prop controls the days that are not in the current month. The default is `false`, and the calendar does not show them.
- The `isDateUnavailable` prop makes specified days unavailable. The user cannot select them and the focus does not go to them.
- Use `monthHeadingStyle="month-year"` on `Calendar.Root` to make the heading in two parts: the month and the year.
- Use `bind:view` and `onViewChange` on `Calendar.Root` to read the view or to change it. The values are `'days'` (the default), `'months'` and `'years'`.
- The function of `isDateUnavailable` can read state. The calendar asks it again when that state changes.

## Accessibility

- Each grid has an accessible name. The name comes from the month heading that the user sees. The day of today has `aria-current="date"`.
- An unavailable cell has `aria-disabled="true"`, but it keeps the focus. Thus a screen reader user can move to it and read it.
- The `ArrowRight` key and the `ArrowLeft` key move the focus by one day. In a right-to-left layout, the `ArrowLeft` key moves to the next day. The `ArrowDown` key and the `ArrowUp` key move the focus by one week.
- The `Home` key and the `End` key move the focus to the first day and to the last day of the month. The `PageUp` key and the `PageDown` key move the focus to the previous month and to the next month. The day number stays the same.
- The `Enter` key and the `Space` key select the date with the focus. In the range mode, they complete the range.
- The month view and the year view use the same grid pattern as the days. The arrow keys move the focus by one cell or by one row. In a right-to-left page, the left arrow and the right arrow follow the visual direction.
- In the month view, `Home` and `End` go to the ends of the row, and `Control` with them goes to January and December. They stop at the bounds. `PageUp` and `PageDown` change the year.
- If `minValue` or `maxValue` excludes the month with the focus, the focus goes to the nearest month in the bounds.
- In the year view, `Home` and `End` go to the ends of the row, and `Control` with them goes to the ends of the list. `PageUp` and `PageDown` move by the rows in view.
- `Escape` in the month view or in the year view goes back to the days. In a popover, the popover stays open, and the next `Escape` closes it.
- When the view changes, the focus moves to the current year, to the current month, or to the focused day. It never falls to the page.
- A view trigger shows its text, and its label says what a press does. It has `aria-haspopup="grid"` and `aria-expanded`. The current cell has `aria-current="date"` when it is today, and a selected cell has `aria-selected`.
- Each cell of the year list and of the month grid picks on `click`. A scroll with a finger does not pick a year. A key that stays down picks one time, thus it does not go through the views to a day.

## API reference

<ApiReference api={api} />
