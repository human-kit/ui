---
title: Chart.Stream
description: Chart.Stream draws the size of many series over time as layers around the middle — an accessible Svelte streamgraph with keyboard and table support.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import api from './api.json';
</script>

# Stream

`Chart.Stream` draws one layer for each series. The thickness of a layer shows its value. The layers are around the middle of the plot, and not on a line at zero. Use it to show how the parts of a total grow and get smaller over time.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<Chart.Root data={[]} xScale={{ type: scaleTime }} xLabel="Month">
	<Chart.Title>Hours of music per month</Chart.Title>
	<Chart.Plot>
		<Chart.Axis position="bottom" />
		<Chart.Stream data={plays} x="month" y="hours" series="genre" />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.DataTable />
</Chart.Root>
```

The mark needs its own `data`, because the y positions are not the values. For the same reason, do not add a y axis: its numbers have no meaning here. The tooltip and the data table show the values.

Set `xLabel` on the root. The names of the points and the header of the table use it.

A stream shows the form of the data, and not exact values. When a user must compare the values, use a stacked [area mark](/docs/chart-area).

## Position of the layers

`offset="wiggle"` moves each place so that the layers have small slopes. The change of one layer then moves the other layers less. `offset="center"` puts the middle of all of the layers on one line, thus the chart is symmetrical.

A series without a row at a place has no thickness there, and no focus target. A negative value has no thickness and no focus target. Its row stays in the data table.

## Keyboard

`ArrowRight` and `ArrowLeft` move in time. `ArrowDown` and `ArrowUp` move to the next or the previous layer.

## Accessibility

The name of a point has its time, its series and its value: "Month Mar, Pop, 31". The layers are hidden from assistive technology. The order of the layers is the order of the legend, from the top.

## Styles

| Element | Attribute | When |
| --- | --- | --- |
| Group of the mark | `data-mark` | Always. The value is `stream`. |
| Group of the mark | `data-offset` | Always: `wiggle` or `center`. |
| Group of a series | `data-series` | The series has a name. |
| Layer | `data-stream-layer` | Always. One for each series. |

The points are circles in the middle of the layers. The demo shows only the point with the focus:

```css
[data-mark='stream'] [data-point]:not([data-focused]) {
	opacity: 0;
}
```

The points also have the attributes of all of the points: `data-point`, `data-focused`, `data-focus-visible` and `data-selected`.

## API reference

<ApiReference api={api} />
