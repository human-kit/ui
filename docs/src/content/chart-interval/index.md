---
title: Chart.Interval
description: Chart.Interval draws error bars and confidence bands on a Svelte chart, with the two values in the names of the points, the tooltip and the data table.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Area from './demos/area.svelte';
	import areaSource from './demos/area.svelte?highlight';
	import api from './api.json';
</script>

# Interval

`Chart.Interval` draws the space between a low value and a high value at each point of a different mark. Use it for error bars, confidence bands and ranges around a line.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';
</script>

<Chart.Root data={trials} x="dose" y="response" xScale={{ type: scaleBand }}>
	<Chart.Title>Response by dose</Chart.Title>
	<Chart.Plot>
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" />
		<Chart.Bar />
		<Chart.Interval data={trials} low="low" high="high" label="95% CI" />
	</Chart.Plot>
	<Chart.DataTable />
</Chart.Root>
```

`low` and `high` are fields of the rows, thus the mark needs the rows: give `data` to the mark also. A row without its two values has no interval. The ends of the intervals go into the domain of the axis.

An interval is not a chart on its own: it adds data to the points of a line, a bar or a dot mark. For a chart of ranges alone, use [`Chart.Span`](/docs/chart-span).

## Shape

`shape="bar"` draws one error bar per point. On a chart with groups of bars, each error bar is on the middle of its own bar. `cap` is the width of the lines at the two ends.

`shape="area"` fills the space between the low values and the high values. A row without an interval makes a gap.

<Demo source={areaSource}><Area /></Demo>

Put an area before the line in `Chart.Plot`. Then the line is on top.

## Series

With a series channel on the root or on the mark, each interval belongs to the point with the same series and the same place. Without a series channel, `name` gives the intervals to the series with that name.

## Accessibility

An interval has no tab stop. Its values are part of the name of the point: "10 mg, 41, 95% CI 34 – 48". The tooltip and the data table have the same text.

`label` gives the interval its name, and it is necessary: two numbers without a name do not tell what they are.

## Styles

| Element           | Attribute       | When                                        |
| ----------------- | --------------- | ------------------------------------------- |
| Group of the mark | `data-mark`     | Always. The value is `interval`.            |
| Group of the mark | `data-shape`    | Always. The value is `bar` or `area`.       |
| Group of a series | `data-series`   | The series has a name.                      |
| Path of a series  | `data-interval` | Always. One path has all of the intervals.  |

An area has the color of the text. Give it an `opacity`, or it hides the grid.

## API reference

<ApiReference api={api} />
