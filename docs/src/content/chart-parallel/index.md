---
title: Chart.Parallel
description: Chart.Parallel draws rows with many values as lines over one axis per value — accessible Svelte parallel coordinates with one focus target per row.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import api from './api.json';
</script>

# Parallel

`Chart.Parallel` draws parallel coordinates. Each value of a row has its own axis, and a row is one line over all of the axes. Use it to find groups and exceptions in rows with more than three values.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<Chart.Root data={[]}>
	<Chart.Title>Cars</Chart.Title>
	<Chart.Plot>
		<Chart.Parallel
			data={cars}
			series="type"
			label={(car) => car.name}
			dimensions={[
				{ value: 'range', label: 'Range' },
				{ value: 'power', label: 'Power' },
				{ value: 'price', label: 'Price', domain: [70, 10] }
			]}
		/>
	</Chart.Plot>
	<Chart.Legend />
	<Chart.DataTable />
</Chart.Root>
```

The mark needs its own `data`. It has its own axes, thus the chart needs no `Chart.Axis` and no `Chart.Grid`.

## Dimensions

Each dimension has a channel, a name and its own scale. The order of the array is the order of the axes. A user compares two axes that are side by side, thus put related values together.

`domain` sets the two ends of an axis. A domain in the reverse order puts the smallest value at the top. In the demo, the top of each axis is the better value.

A row without a value has a gap at that axis. The value is then not in the name of the line. A row without any value has no line, but its row stays in the data table.

## Many rows

Lines over lines are not easy to read. Give the lines a low opacity, and a thicker line for the row with the focus or the selection.

## Keyboard

`ArrowRight` and `ArrowLeft` move to the next or the previous row of the series. `ArrowDown` and `ArrowUp` move to the next or the previous series. A row is one focus target, and not one for each axis.

## Accessibility

The name of a line has all of its values: "City S, Electric, Range 265 km, Power 70 kW, Weight 1210 kg, Price €24k". Give a `label`, or the name starts with the number of the row. The axes are hidden from assistive technology.

## Styles

| Element | Attribute | When |
| --- | --- | --- |
| Group of the mark | `data-mark` | Always. The value is `parallel`. |
| Group of a series | `data-series` | The series has a name. |
| Group of the axes | `data-parallel-axes` | Always. |
| Line of an axis | `data-parallel-axis` | Always. |
| Name of an axis | `data-parallel-label` | Always. |
| Values at the ends of an axis | `data-parallel-tick` | Always. Two for each axis. |

The lines have a stroke and no fill.

The lines also have the attributes of all of the points: `data-point`, `data-focused`, `data-focus-visible` and `data-selected`.

## API reference

<ApiReference api={api} />
