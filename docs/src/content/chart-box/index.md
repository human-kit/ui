---
title: Chart.Box
description: Chart.Box draws box plots — accessible Svelte charts of the median, the quartiles, the range and the outliers of each group, with a helper for the numbers.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import api from './api.json';
</script>

# Box

`Chart.Box` draws a box plot: one box for each group of values. The box goes from the first to the third quartile, and the line in it is the median. The whiskers show the range, and circles show the outliers.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';
	import { boxes } from '@human-kit/ui/chart/transforms/quartiles';

	const data = $derived(boxes(calls, { by: 'team', value: 'minutes' }));
</script>

<Chart.Root xScale={{ type: scaleBand }}>
	<Chart.Title>Minutes per call</Chart.Title>
	<Chart.Plot>
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" />
		<Chart.Box {data} x="group" />
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>
```

## Numbers

`boxes` makes the numbers of each group from the rows. The mark also accepts rows from a server with the fields `low`, `q1`, `median`, `q3`, `high` and `outliers`. A row without one of the first five numbers has no box. Its row in the data table has the numbers that are there.

A quartile between two values is on the straight line between them. A whisker goes to the last value that is not more than 1.5 times the height of the box from the box. The values out of the whiskers are outliers. `whisker` changes the 1.5, and `whisker: Infinity` makes no outliers.

## Horizontal boxes and series

Categories on the y axis make horizontal boxes: give `y="group"` and the band scale to the y axis. With a `series` channel, the boxes of one category are side by side.

## Keyboard

`ArrowRight` and `ArrowLeft` move to the next or the previous box. With horizontal boxes, `ArrowDown` and `ArrowUp` do this. `Home` and `End` move to the first and the last box.

## Accessibility

The name of a box has its numbers: "Chat, Median 8, Quartiles 6 – 11, Range 2 – 14, Outliers 1". The name has the number of outliers, and the data table has their values.

The words of the numbers follow the `locale` of the chart. Without it, they follow the locale of `LocaleProvider`. There are words for English, Spanish, Portuguese, French, German and Italian. `valueLabels` changes them.

## Styles

| Element           | Attribute          | When                                             |
| ----------------- | ------------------ | ------------------------------------------------ |
| Group of the mark | `data-mark`        | Always. The value is `box`.                      |
| Group of the mark | `data-orientation` | Always. The value is `vertical` or `horizontal`. |
| Group of a series | `data-series`      | The series has a name.                           |

A box is one path with a stroke and without a fill. Give it a CSS `fill` to fill the box and the circles.

The boxes also have the attributes of all of the points: `data-point`, `data-focused`, `data-focus-visible` and `data-selected`.

## API reference

<ApiReference api={api} />
