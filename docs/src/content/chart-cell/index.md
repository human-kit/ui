---
title: Chart.Cell
description: Chart.Cell draws a heatmap — accessible Svelte cells on two band scales with a color scale, two-dimensional arrow keys, a color legend and a calendar layout.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Calendar from './demos/calendar.svelte';
	import calendarSource from './demos/calendar.svelte?highlight';
	import api from './api.json';
</script>

# Cell

`Chart.Cell` draws one cell for each row, in the band of its x value and the band of its y value. The color of the cell shows a third value. A heatmap is a chart with a cell mark and two band scales.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';
</script>

<Chart.Root
	data={visits}
	x="hour"
	y="day"
	xScale={{ type: scaleBand }}
	yScale={{ type: scaleBand }}
>
	<Chart.Title>Visits by day and hour</Chart.Title>
	<Chart.Plot>
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" />
		<Chart.Cell data={visits} value="count" valueLabel="Visits" />
	</Chart.Plot>
	<Chart.ColorLegend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>
```

The `value` channel is a field of the rows, thus the mark needs the rows: give `data` to the mark also. Then an incorrect field name is a type error.

The rows and the columns are in the order of their first appearance in the data. A number can be a category, for example the hour of a day. A row without a finite value has no cell. Its categories stay in the data table, with an empty cell.

## Color scale

The mark sets no color. Each cell gives its place on the color scale in two forms:

- `--value` is a CSS custom property from 0 to 1: the place of the value in the domain. Use it for a continuous color.
- `data-step` is the index of the step of the value, from 0. Use it for a color per step.

```css
/* Continuous. */
.chart [data-mark='cell'] [data-point] {
	color: color-mix(in oklab, #2563eb calc(var(--value) * 100%), white);
}

/* One color per step. */
.chart [data-step='0'] {
	color: #dbeafe;
}
```

The domain goes from the smallest to the largest value. Give `domain` to use other ends. For values above and below zero, give a domain with zero in its middle, for example `[-10, 10]`.

`steps` is the number of steps, or the limits between the steps. A number makes steps of about the same size, with their limits at round numbers. The limits `[10, 50]` make three steps: below 10, from 10 to 50, and 50 and more.

When all of the values are whole numbers, two steps do not share a number in the legend: "8 – 19" and "20 – 29". There are then no more steps than whole numbers.

`Chart.ColorLegend` shows each step with its values. Its items have the same `--value` and `data-step`, thus one CSS rule gives the color to the cells and to the legend.

## Calendar

`calendarDays` changes rows with a date into the days of full weeks. `scaleWeek` is a band scale for those weeks, with a tick at each month.

<Demo source={calendarSource}><Calendar /></Demo>

A day is a day of the calendar, not 24 hours. Thus a change to or from daylight saving time does not move a day. Two rows of one day are added. `fill: 0` gives the value 0 to a day without a row.

`label` gives a cell its name. In a calendar, the date is a better name than the week and the day of the week.

## Keyboard

The arrow keys move in the grid. `ArrowRight` and `ArrowLeft` move to the next or the previous cell of the row. `ArrowUp` and `ArrowDown` move to the cell in the same column of the previous or the next row. When that cell has no value, the nearest cell of that row gets the focus. `Home` and `End` move to the first and the last cell of the row.

## Accessibility

The name of a cell has its x value, its y value and its value: "10:00, Mon, Visits 31". Give `xLabel` and `yLabel` to the root to put a name before the x and y values.

Color does not show the value alone. Use at least one of these: `labels`, `Chart.Tooltip` or `Chart.DataTable`. The data table has one row for each y value and one column for each x value, as on the screen.

## Styles

| Element             | Attribute          | When                                                    |
| ------------------- | ------------------ | ------------------------------------------------------- |
| Group of the mark   | `data-mark`        | Always. The value is `cell`.                            |
| Group of a row      | `data-row`         | Always.                                                 |
| Cell                | `data-step`        | Always. The value is the index of the step.             |
| Cell                | `--value`          | Always. The place of the value in the domain, 0 to 1.   |
| Group of the labels | `data-cell-labels` | `labels` is set.                                        |
| Label               | `data-cell-label`  | Always. The label also has the `data-step` of its cell. |

The cells also have the attributes of all of the points: `data-point`, `data-focused`, `data-focus-visible` and `data-selected`.

## API reference

<ApiReference api={api} />
