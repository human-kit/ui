---
title: Chart.Beeswarm
description: Chart.Beeswarm draws each value of a category without one point over another — an accessible Svelte beeswarm and strip plot with keyboard support.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import api from './api.json';
</script>

# Beeswarm

`Chart.Beeswarm` draws a point for each value of a category. Points that would touch go to the side, thus a user sees each one. The form of the group shows where most of the values are.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';
</script>

<Chart.Root data={trips} x="transport" y="minutes" xScale={{ type: scaleBand }}>
	<Chart.Title>The time of the trips</Chart.Title>
	<Chart.Plot>
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" />
		<Chart.Beeswarm />
	</Chart.Plot>
	<Chart.DataTable />
</Chart.Root>
```

One axis has categories, and it needs a band scale. Categories on the y axis make horizontal swarms. For one group without a category, use a channel with one name: `y={() => 'All trips'}`.

The position on the other axis is always exact. The position across the band has no meaning.

## Room

A swarm stays in its band. When a band has no room for each point, some points go over others. Then use a smaller `r`, or a [violin](/docs/chart-violin) or a [box plot](/docs/chart-box). For more than some hundreds of values, these two marks also have fewer stops for the keyboard.

## Keyboard

`ArrowRight` and `ArrowLeft` move to the next higher or lower value of the category, and then to the next category. `ArrowDown` and `ArrowUp` move to the next or the previous series.

## Accessibility

The name of a point has its values and its series, as the name of a [dot](/docs/chart-dot) does. Each series has a different shape, thus the color is not the only difference.

## Styles

| Element | Attribute | When |
| --- | --- | --- |
| Group of the mark | `data-mark` | Always. The value is `beeswarm`. |
| Group of the mark | `data-orientation` | Always: `vertical` or `horizontal`. |
| Group of a series | `data-series` | The series has a name. |
| Group of a series | `data-symbol` | Always. The name of its shape. |


The points also have the attributes of all of the points: `data-point`, `data-focused`, `data-focus-visible` and `data-selected`.

## API reference

<ApiReference api={api} />
