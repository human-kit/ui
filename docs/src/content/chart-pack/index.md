---
title: Chart.Pack
description: Chart.Pack draws a hierarchy as circles in circles — an accessible Svelte circle packing and packed bubble chart with full keyboard support.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import api from './api.json';
</script>

# Pack

`Chart.Pack` draws each node of a hierarchy as a circle, with its children in it. The area of a node without children shows its value. Use it to show groups. For an exact comparison, use a [treemap](/docs/chart-treemap) or a [bar mark](/docs/chart-bar).

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<Chart.Root>
	<Chart.Title>Energy per year</Chart.Title>
	<Chart.Plot>
		<Chart.Pack data={rows} key="id" parent="in" value="energy" />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.DataTable />
</Chart.Root>
```

Each row is a node, with a key and the key of its parent. A row without a parent is on the top level. The value of a parent is the sum of its children.

Rows without a parent make one group of circles: a packed bubble chart.

## Area

All of the nodes without children use one scale. The circle of a parent is around its children, thus its area is larger than its value. Read the value of a parent from its text.

A label shows only on a node without children, and only when it fits.

## Keyboard

`ArrowDown` moves to the first child, and `ArrowUp` moves to the parent. `ArrowRight` and `ArrowLeft` move to the next or the previous node with the same parent. `Home` and `End` move to the first and the last node.

## Accessibility

The name of a node has its path, its value and its share of the total: "Kitchen / Oven, kWh 310, 13.5%". The labels are hidden from assistive technology.

## Styles

| Element | Attribute | When |
| --- | --- | --- |
| Group of the mark | `data-mark` | Always. The value is `pack`. |
| Circle | `data-category` | Always. The value is the name of its top level node. |
| Circle | `data-depth` | Always. The value is its level, from 0. |
| Group of the labels | `data-pack-labels` | `labels` is not `false`. |


The circles also have the attributes of all of the points: `data-point`, `data-focused`, `data-focus-visible` and `data-selected`.

## API reference

<ApiReference api={api} />
