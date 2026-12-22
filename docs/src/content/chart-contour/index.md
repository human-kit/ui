---
title: Chart.Contour
description: Chart.Contour draws the regions where most rows are — an accessible Svelte contour and 2D density chart with a clear name for each region.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import api from './api.json';
</script>

# Contour

`Chart.Contour` shows where many rows with two values are. Each region is the smallest one with a share of the rows in it. Use it to see the groups in a large set of rows.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<Chart.Root data={[]} xLabel="Eruption (min)" yLabel="Wait (min)">
	<Chart.Title>Eruptions of a geyser</Chart.Title>
	<Chart.Plot>
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" />
		<Chart.Contour data={eruptions} x="minutes" y="wait" />
	</Chart.Plot>
	<Chart.ColorLegend />
	<Chart.DataTable />
</Chart.Root>
```

The mark needs its own `data`. Many contour charts show a density without a unit. Here a region has a meaning that a user can say: "half of the rows are here".

## Levels

`levels` has the shares, from 0 to 1. The default is 25%, 50%, 75% and 95%. A region can have more than one part: two groups of rows make two parts of one region.

`bandwidth` sets how smooth the regions are, in pixels. A small value shows each group. A large value makes one round region.

A region needs many rows. For fewer than about 30 rows, use a [dot mark](/docs/chart-dot). To show the number of rows in each place, use [Hexbin](/docs/chart-hexbin).

## With dots

A dot mark after the contour mark shows the rows on the regions. A pointer near a dot then finds the dot, and in the other places it finds the region.

## Keyboard

`ArrowRight` moves to the next smaller region, and `ArrowLeft` moves back. With more than one series, `ArrowDown` and `ArrowUp` move to the next or the previous series.

## Accessibility

The name of a region has its share and its bounds: "50%, Eruption (min) 1.7 – 4.9, Wait (min) 50 – 86". Set `xLabel` and `yLabel` on the root. The data table has the same values. The bounds are around all of the parts of a region.

## Styles

| Element           | Attribute     | When                                                                             |
| ----------------- | ------------- | -------------------------------------------------------------------------------- |
| Group of the mark | `data-mark`   | Always. The value is `contour`.                                                  |
| Group of a series | `data-series` | The series has a name.                                                           |
| Region            | `data-step`   | Always. The value is its place, from 0 for the largest region.                   |
| Region            | `--value`     | Always. A CSS custom property: 1 less the share. The smallest region has the largest value. |

The regions are filled, and the smaller ones are on the larger ones. For lines only, set `fill: none` and a `stroke`.

The regions also have the attributes of all of the points: `data-point`, `data-focused`, `data-focus-visible` and `data-selected`.

## API reference

<ApiReference api={api} />
