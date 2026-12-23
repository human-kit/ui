---
title: Chart.Waffle
description: Chart.Waffle shows the parts of a whole as cells of a grid — an accessible Svelte waffle chart where each part is one keyboard focus target.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import api from './api.json';
</script>

# Waffle

`Chart.Waffle` divides a grid of cells between the parts of a whole. A user can count the cells. Thus a small part is easier to compare than in a pie.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';
</script>

<Chart.Root data={trips} x="transport" y="people" xScale={{ type: scaleBand }}>
	<Chart.Title>How people go to work</Chart.Title>
	<Chart.Plot>
		<Chart.Waffle />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.DataTable />
</Chart.Root>
```

The x channel gives the parts, and the y channel gives their values. The parts are in the order of the data. The mark draws only the first series.

## Cells

`columns` and `rows` set the grid. The default is 10 by 10, thus a cell is 1% of the total. The cells are squares, and they go along the rows from the top.

A share is often not a whole number of cells. The mark rounds the shares, and the sum is always all of the cells. A small part has one cell, thus a user can see it. The text of the part has the exact share.

With many small parts, this rule would make the large parts too small. Then the smallest parts have no cell. The keyboard and the data table still have them. Put such parts together in one part, for example "Other".

A negative value is not a part of a whole, and it has no cells. Its row stays in the data table, without a share.

## Keyboard

Each arrow moves to the next or the previous part. A part is one focus target, and not one for each cell. `Home` and `End` move to the first and the last part.

## Accessibility

The name of a part has its category, its value and its share: "Train, 412, 41.2%". The data table has the same values.

## Styles

| Element | Attribute | When |
| --- | --- | --- |
| Group of the mark | `data-mark` | Always. The value is `waffle`. |
| Group of the series | `data-series` | The series has a name. |
| Part | `data-category` | Always. The value is its category as text. |

One path has all of the cells of a part. A `stroke` thus goes around each cell.

The parts also have the attributes of all of the points: `data-point`, `data-focused`, `data-focus-visible` and `data-selected`.

## API reference

<ApiReference api={api} />
