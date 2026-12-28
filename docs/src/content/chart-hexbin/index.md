---
title: Chart.Hexbin
description: Chart.Hexbin counts many rows in a grid of hexagons — an accessible Svelte hexbin chart for thousands of points, with keyboard and screen reader support.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import api from './api.json';
</script>

# Hexbin

`Chart.Hexbin` divides the plot into hexagons and counts the rows in each one. Use it when a [dot mark](/docs/chart-dot) has so many dots that they hide each other.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<Chart.Root data={[]} xLabel="Distance (km)" yLabel="Time (min)">
	<Chart.Title>Time and distance of the trips</Chart.Title>
	<Chart.Plot>
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" />
		<Chart.Hexbin data={trips} x="distance" y="minutes" valueLabel="Trips" />
	</Chart.Plot>
	<Chart.ColorLegend />
	<Chart.DataTable />
</Chart.Root>
```

The mark needs its own `data`. A hexagon without a row is not in the chart.

## Size of the hexagons

`r` is the distance from the center to a corner, in pixels. The hexagons keep this size when the chart gets a different width. Thus the numbers in the hexagons change with the width of the chart. For the same groups at each width, use [`bin`](/docs/chart-scales) on the two values and a [cell mark](/docs/chart-cell).

A hexagon at the edge goes out of the plot by half of its size. The margin of the chart has room for it.

## Colors

The color scale starts at 0 and ends at the largest number of rows. `domain` and `steps` change it, as in the cell mark. Use the same `domain` for two charts that a user compares.

Without a `domain`, the largest number of rows comes from the width of the chart, and the server does not know the width. Until the chart has its width, `Chart.ColorLegend` shows each step with a dash, and the `from` and the `to` of a step are `NaN`. To keep the items in their places when the numbers come, give each item a minimum width in your CSS, or give `domain`.

## Keyboard

`ArrowRight` and `ArrowLeft` move in a row of hexagons. `ArrowDown` and `ArrowUp` move to the nearest hexagon in the next or the previous row. `Home` and `End` move to the ends of the row.

## Accessibility

The name of a hexagon has the values at its center and the number of rows: "Distance (km) 12, Time (min) 35, Trips 28". Set `xLabel` and `yLabel` on the root, or the name has numbers without a meaning. The word before the number follows the `locale` of the chart, and `valueLabel` changes it.

A chart with 5,000 rows has about 200 hexagons, thus a keyboard user can go through it.

## Styles

| Element           | Attribute   | When                                                                                             |
| ----------------- | ----------- | ------------------------------------------------------------------------------------------------ |
| Group of the mark | `data-mark` | Always. The value is `hexbin`.                                                                   |
| Group of a row    | `data-row`  | Always.                                                                                          |
| Hexagon           | `data-step` | Always. The value is the step of the color scale, from 0.                                        |
| Hexagon           | `--value`   | Always. A CSS custom property: the place of the number of rows in the domain, from 0 to 1.       |

```css
[data-mark='hexbin'] [data-point] {
	color: color-mix(in oklab, blue calc(var(--value) * 100%), white);
}
```

The hexagons also have the attributes of all of the points: `data-point`, `data-focused`, `data-focus-visible` and `data-selected`.

## API reference

<ApiReference api={api} />
