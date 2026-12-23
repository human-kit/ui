---
title: Chart.Mosaic
description: Chart.Mosaic draws columns with a width and a height that are both data — an accessible Svelte marimekko chart with full names for every part.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import api from './api.json';
</script>

# Mosaic

`Chart.Mosaic` makes a marimekko chart. The width of a column shows the total of a category. The height of a part shows its share of the column. Thus the area of a part shows its value.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';
</script>

<Chart.Root data={[]} xScale={{ type: scaleBand }} yFormat={{ style: 'percent' }}>
	<Chart.Title>Customers by region and plan</Chart.Title>
	<Chart.Plot>
		<Chart.Axis position="left" />
		<Chart.Mosaic data={customers} x="region" y="count" series="plan" />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.DataTable />
</Chart.Root>
```

The mark needs its own `data`. The x scale must be a band scale, because it gives the order of the categories. The y axis goes from 0 to 1, thus `yFormat` can show percentages.

Do not add a bottom axis: its bands have one width, and the columns do not. The mark writes the names of the categories below the columns. A name without room is hidden, and the tooltip shows it.

The first series is at the top of each column. A negative value is not a part of a whole, and it has no area. Its row stays in the data table, without a share.

## Keyboard

`ArrowRight` and `ArrowLeft` move to the same series in the next or the previous column. `ArrowDown` and `ArrowUp` move in the column.

## Accessibility

The name of a part has all of the data in its shape: "Europe (41.6%), Team, Customers 140, 33.3%". The first percentage is the share of the column, and the last one is the share in the column.

The color shows only the series, and the name has it too. For exact comparisons, add `Chart.DataTable`.

## Styles

| Element | Attribute | When |
| --- | --- | --- |
| Group of the mark | `data-mark` | Always. The value is `mosaic`. |
| Group of a series | `data-series` | The series has a name. |
| Group of the names | `data-mosaic-labels` | `labels` is `true`. |


The parts also have the attributes of all of the points: `data-point`, `data-focused`, `data-focus-visible` and `data-selected`.

## API reference

<ApiReference api={api} />
