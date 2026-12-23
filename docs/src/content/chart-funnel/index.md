---
title: Chart.Funnel
description: Chart.Funnel draws the stages of a process — an accessible Svelte funnel chart with the share of the first stage in each name, the tooltip and the table.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import api from './api.json';
</script>

# Funnel

`Chart.Funnel` draws one stage for each row, from the top down. The width of a stage shows its value. Use it for a process in which each stage has fewer items than the stage before it.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';
</script>

<Chart.Root data={stages} x="stage" y="people" xScale={{ type: scaleBand }}>
	<Chart.Title>From a visit to an order</Chart.Title>
	<Chart.Plot>
		<Chart.Funnel />
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>
```

The stages are in the order of the rows, and all of them have the same height. The largest value fills the width of the plot. A row with a negative value has no stage. Its row stays in the data table, without a share.

`shape="taper"` goes from the width of a stage to the width of the next one. `shape="bar"` keeps one width for each stage.

## Labels

A label has the category and the value of its stage. `labels` can be a function that writes a different text. A label can be wider than its stage, thus use a color that is readable on the stage and on the page.

## Keyboard

All of the arrow keys move in the stages: `ArrowDown` and `ArrowRight` move to the next stage. `Home` and `End` move to the first and the last stage.

## Accessibility

The name of a stage has its category, its value and its share of the first stage: "Orders, People 860, 10.2%". The data table has a column with the share.

## Styles

| Element           | Attribute            | When                                      |
| ----------------- | -------------------- | ----------------------------------------- |
| Group of the mark | `data-mark`          | Always. The value is `funnel`.            |
| Group of the mark | `data-shape`         | Always. The value is `taper` or `bar`.    |
| Stage             | `data-category`      | Always. The value is the category.        |
| Group of labels   | `data-funnel-labels` | `labels` is set.                          |

The points also have the attributes of all of the points: `data-point`, `data-focused`, `data-focus-visible` and `data-selected`.

## API reference

<ApiReference api={api} />
