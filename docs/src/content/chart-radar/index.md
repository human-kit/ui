---
title: Chart.Radar
description: Chart.Radar draws one shape per series on axes around a center — an accessible Svelte radar chart where every point is a keyboard focus target.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import api from './api.json';
</script>

# Radar

`Chart.Radar` draws the categories around a center, and one shape for each series. The distance from the center shows the value. Use it to compare the profile of two or three series.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';
</script>

<Chart.Root
	data={scores}
	x="skill"
	y="score"
	series="model"
	xScale={{ type: scaleBand }}
	yScale={{ domain: [0, 100] }}
>
	<Chart.Title>Scores of two cars</Chart.Title>
	<Chart.Plot>
		<Chart.Radar />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.DataTable />
</Chart.Root>
```

The x channel gives the categories, and it needs a band scale. The y channel gives the distance, from the start to the end of the y domain. The mark draws its own rings and lines, thus the chart needs no `Chart.Axis` and no `Chart.Grid`.

All of the categories use one scale. For values with different units, change them to a common scale first, for example 0 to 100.

## Missing values

A category without a value makes a gap. The shape then stays open and has no surface, because a closed shape shows a value that is not there.

## Keyboard

`ArrowRight` moves clockwise to the next category, and `ArrowLeft` moves back. `ArrowUp` and `ArrowDown` move to the same category of the previous or the next series.

## Accessibility

The name of a point has its category, its series and its value: "Speed, Compact, 62". The rings, the lines and the names around the circle are hidden from assistive technology. A radar chart is not easy to read for exact values, thus add `Chart.DataTable`.

## Styles

| Element           | Attribute           | When                                    |
| ----------------- | ------------------- | --------------------------------------- |
| Group of the mark | `data-mark`         | Always. The value is `radar`.           |
| Group of a series | `data-series`       | The series has a name.                  |
| Shape of a series | `data-radar-line`   | Always. It has a stroke, and a fill when each category has a value. |
| Group of the grid | `data-radar-grid`   | `grid` is `true`.                       |
| Ring              | `data-ring`         | One for each tick of y.                 |
| Lines             | `data-spokes`       | One path for all of the categories.     |
| Group of names    | `data-radar-labels` | `labels` is `true`.                     |

Give the shape a low `fill-opacity`, or it hides the other series.

The points also have the attributes of all of the points: `data-point`, `data-focused`, `data-focus-visible` and `data-selected`.

## API reference

<ApiReference api={api} />
