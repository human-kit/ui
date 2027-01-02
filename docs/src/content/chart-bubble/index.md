---
title: Chart.Bubble
description: Chart.Bubble draws dots with a size — an accessible Svelte bubble chart that puts three values in each name, the tooltip and the data table.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import api from './api.json';
</script>

# Bubble

`Chart.Bubble` draws one circle for each row. The position shows two values, and the area of the circle shows a third one. For dots of one size, use [`Chart.Dot`](/docs/chart-dot).

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<Chart.Root xLabel="Income" yLabel="Age">
	<Chart.Title>Cities</Chart.Title>
	<Chart.Plot>
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" />
		<Chart.Bubble
			data={cities}
			x="income"
			y="age"
			size="people"
			label={(city) => city.name}
			sizeLabel="People"
		/>
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>
```

`size` is a field of the rows, thus the mark needs the rows: give `data` to the mark. A row without a size of zero or more has no bubble. It is one of the last rows of the data table, with the values that it has.

`r` is the radius of the largest bubble, in pixels. The area is in proportion to the size, not the radius. A value that is four times larger makes a radius that is two times larger.

A bubble at the edge of the domain goes out of the plot. Give a larger `domain` to the scales when that is a problem.

## Keyboard

The bubbles of a series are in the order of x. `ArrowRight` and `ArrowLeft` move to the next or the previous bubble. `ArrowUp` and `ArrowDown` move to the nearest bubble of the previous or the next series.

## Accessibility

The name of a bubble has its label and its three values: "Carden, Coast, Income 48, Age 79, Millions of people 8.6". Without `label`, the x and the y value identify the bubble. The data table has one column for each value.

A small bubble can be on a large one. The pointer then finds the small one.

## Styles

| Element           | Attribute     | When                           |
| ----------------- | ------------- | ------------------------------ |
| Group of the mark | `data-mark`   | Always. The value is `bubble`. |
| Group of a series | `data-series` | The series has a name.         |

Give the bubbles a `fill-opacity`, thus a bubble below a different one stays visible. The color is the only sign of the series on the screen. For readers who do not see the color, the names, the tooltip and the table have the series as text.

The points also have the attributes of all of the points: `data-point`, `data-focused`, `data-focus-visible` and `data-selected`.

## API reference

<ApiReference api={api} />
