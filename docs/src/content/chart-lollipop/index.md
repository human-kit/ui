---
title: Chart.Lollipop
description: Chart.Lollipop draws each value as a point on a stem — an accessible Svelte lollipop and dumbbell chart where every value is one keyboard focus target.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Dumbbell from './demos/dumbbell.svelte';
	import dumbbellSource from './demos/dumbbell.svelte?highlight';
	import api from './api.json';
</script>

# Lollipop

`Chart.Lollipop` draws a point at each value, and a stem from zero to the point. It shows the same data as a bar chart with less ink. Use it for many categories with values that are almost the same.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';
</script>

<Chart.Root data={sports} x="minutes" y="sport" yScale={{ type: scaleBand }}>
	<Chart.Title>Minutes of sport per month</Chart.Title>
	<Chart.Plot>
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" />
		<Chart.Lollipop />
	</Chart.Plot>
	<Chart.DataTable />
</Chart.Root>
```

Categories on the y axis make horizontal stems. Categories on the x axis make vertical stems. With more than one series, the stems of a category are side by side.

## Dumbbell chart

`stem="range"` puts all of the series of a category on one line, and draws one stem from the lowest to the highest value. Use it to compare two values of each category.

<Demo source={dumbbellSource}><Dumbbell /></Demo>

A dumbbell does not start at zero, thus the scale can use `zero: false`.

## Keyboard

The arrows in the direction of the categories move to the next or the previous category. The other two arrows move to the same category of the next or the previous series. A point and its stem are one focus target.

## Accessibility

The name of a point has its category, its series and its value: "Design, 2020, 31". Each series also has its own shape, in the plot and in the legend. Thus color does not identify a series alone. The stems are hidden from assistive technology.

## Styles

| Element           | Attribute          | When                                                        |
| ----------------- | ------------------ | ----------------------------------------------------------- |
| Group of the mark | `data-mark`        | Always. The value is `lollipop`.                            |
| Group of the mark | `data-orientation` | Always: `vertical` or `horizontal`.                         |
| Group of the mark | `data-stem`        | Always: `zero` or `range`.                                  |
| Group of a series | `data-series`      | The series has a name.                                      |
| Group of a series | `data-symbol`      | Always. The value is the shape of its points.               |
| Path of the stems | `data-stems`       | One for each series, or one in the first series for `range`. |

The points and the stems use `currentColor`. Set `stroke-width` on `[data-stems]` for thicker stems. With `stem="range"`, give `[data-stems]` a neutral color, because the stem is part of all of the series.

The points also have the attributes of all of the points: `data-point`, `data-focused`, `data-focus-visible` and `data-selected`.

## API reference

<ApiReference api={api} />
