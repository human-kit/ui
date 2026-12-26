---
title: Chart Scales
description: The linear, logarithmic, power, time, band and point scales of the charts of @human-kit/ui — pure functions on their own subpaths, used as the type of a chart axis or on their own.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Band from './demos/band.svelte';
	import bandSource from './demos/band.svelte?highlight';
	import Log from './demos/log.svelte';
	import logSource from './demos/log.svelte?highlight';
	import Functions from './demos/functions.svelte';
	import functionsSource from './demos/functions.svelte?highlight';
	import api from './api.json';
</script>

# Scales

A scale maps a value of the data to a position in pixels. Each scale is a pure function on its own subpath. Thus a chart includes only the scales that it imports.

| Scale         | Subpath                             | Values                |
| ------------- | ----------------------------------- | --------------------- |
| `scaleLinear` | `@human-kit/ui/chart/scales/linear` | `number`              |
| `scaleLog`    | `@human-kit/ui/chart/scales/log`    | `number` above zero   |
| `scalePower`  | `@human-kit/ui/chart/scales/power`  | `number`              |
| `scaleTime`   | `@human-kit/ui/chart/scales/time`   | `Date`                |
| `scaleBand`   | `@human-kit/ui/chart/scales/band`   | `string` (categories) |
| `scalePoint`  | `@human-kit/ui/chart/scales/point`  | `string` (categories) |
| `scaleWeek`   | `@human-kit/ui/chart/scales/week`   | The weeks of a [calendar](/docs/chart-cell#calendar) |

## As the type of an axis

Give the scale function as the `type` of `xScale` or `yScale`. The default type is `scaleLinear`.

```svelte
<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleTime } from '@human-kit/ui/chart/scales/time';
</script>

<Chart.Root
	data={rows}
	x="day"
	y="value"
	xScale={{ type: scaleTime }}
	yScale={{ domain: [0, 100] }}
>
	<!-- … -->
</Chart.Root>
```

The root does not choose the scale from the values. A choice from the values puts all of the scales in each bundle. In a development build, the root writes a warning when the x values are dates and the x scale is not a time scale. It also writes a warning when the values are strings and the scale is not a band scale.

The other options of a scale are on the [Chart](/docs/chart) page: `domain`, `zero`, `nice` and `padding`.

## Linear

`scaleLinear` maps numbers to positions in proportion. Its ticks are 1, 2 or 5 times a power of ten. A tick label has as many decimals as the step between the ticks.

The name of a point, the tooltip and the data table show at most three decimals. When the step is very small, they show one more than the tick labels. Thus the name of 0.0002 is "0.0002" on an axis from 0.0001 to 0.0003.

A value that is too small for these decimals shows its first three digits. Thus 0.0004 next to 1,000 is "0.0004", not "0", but the tick labels do not change. A `format` that you give applies to all of the values.

## Logarithmic

`scaleLog` gives the same distance to each multiplication by ten. Use it for values of very different sizes. A straight line then shows a constant rate of growth.

```svelte
<Chart.Root data={rows} x="year" y="users" yScale={{ type: scaleLog, zero: false }}>
```

A logarithm has no zero, and the vertical axis of a chart starts at zero without a setting. Thus give `zero: false`. Do not use this scale for bars, because the length of a bar needs a zero.

<Demo source={logSource}><Log /></Demo>

## Power

`scalePower(exponent)` makes a type of scale. `scalePower(0.5)` is a square root scale: small values get more space, and zero is in the scale. Values below zero keep their sign.

## Time

`scaleTime` maps dates to positions in proportion. Its ticks are at calendar boundaries: years, quarters, months, Sundays, days, hours, minutes and seconds. It makes its labels with `Intl.DateTimeFormat`, and it does not include a calendar library.

All of the tick labels show the same calendar field: "2025", "Mar", "Mar 5" or "9:00 AM". Where a year starts, a second line shows it, for example "2025" below "Jan". A vertical axis has the two on one line. Between ticks of hours, midnight shows its day. The name of a point shows the date in full, as precise as the data.

A time scale starts at the first date of the data, on both axes. Give `zero: true` to start it at the year 1970. A bar or an area whose values are dates starts at the edge of the plot.

## Band

`scaleBand` divides the range into one band for each category. The order of the bands is the order of the first appearance of the categories in the data. The scale gives the middle of a band, and `bandwidth` gives its width.

`padding` is the space between two bands, as a fraction of a step. Half of it is at each end. The default is 0.2.

<Demo source={bandSource}><Band /></Demo>

## Point

`scalePoint` puts each category at one position, without a band. The first category is at the start of the plot and the last one is at the end. Use it for lines across categories, as in a [slope chart](/docs/chart-line#slope-and-bump-charts). `padding` is the space at each end, and its default is 0.

## As pure functions

Each scale function also works without a chart. It takes a domain, a range and, for a band scale, the categories. It returns a `Scale`: a function from a value to a position, with the ticks and the formats of the scale.

<Demo source={functionsSource}><Functions /></Demo>

A value of a scale is a number. A date is its time in milliseconds, and a category is its index in `categories`.

## API reference

<ApiReference api={api} />
