---
title: Chart.PolarArea
description: Chart.PolarArea draws categories around a center with an area for each value — an accessible Svelte polar area and rose chart with keyboard support.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import api from './api.json';
</script>

# PolarArea

`Chart.PolarArea` gives each category the same angle around a center. The area of a slice shows its value. Use it for categories that make a cycle, for example the months of a year or the hours of a day.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';
</script>

<Chart.Root data={visits} x="month" y="count" series="cause" xScale={{ type: scaleBand }}>
	<Chart.Title>Visits to a clinic</Chart.Title>
	<Chart.Plot>
		<Chart.PolarArea />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.DataTable />
</Chart.Root>
```

The x channel gives the categories, and it needs a band scale. The mark draws its own rings and names, thus the chart needs no `Chart.Axis` and no `Chart.Grid`.

## Area and radius

The radius is the square root of the value. Thus a value that is two times larger has two times the area. The rings are at round values, and they are nearer to each other at the edge.

With more than one series, the values of a category are one on the other. The first series is at the center. Only this series starts at zero, thus the others are not easy to compare. For an exact comparison, use a [bar mark](/docs/chart-bar).

A negative value has no area and no focus target. Its row stays in the data table. A development build writes a warning.

## Keyboard

`ArrowRight` moves clockwise to the next category, and `ArrowLeft` moves back. `ArrowDown` and `ArrowUp` move to the same category of the next or the previous series.

## Accessibility

The name of a slice has its category, its series and its value: "Jan, Flu, 62". The rings and the names around the circle are hidden from assistive technology.

## Styles

| Element | Attribute | When |
| --- | --- | --- |
| Group of the mark | `data-mark` | Always. The value is `polar-area`. |
| Group of a series | `data-series` | The series has a name. |
| Slice | `data-category` | Always. The value is its category as text. |
| Group of the grid | `data-polar-grid` | `grid` is `true`. |
| Ring | `data-ring` | One for each tick of y. |
| Group of the names | `data-polar-labels` | `labels` is `true`. |


The slices also have the attributes of all of the points: `data-point`, `data-focused`, `data-focus-visible` and `data-selected`.

## API reference

<ApiReference api={api} />
