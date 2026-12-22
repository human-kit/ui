---
title: Chart.Icicle
description: Chart.Icicle draws the levels of a hierarchy as rows of tiles — an accessible Svelte icicle and flame chart with keyboard support for every node.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import api from './api.json';
</script>

# Icicle

`Chart.Icicle` draws each level of a hierarchy as a row of tiles. The length of a tile shows its value, and its children are below it. The lengths have a common line, thus they are easier to compare than the angles of a [sunburst](/docs/chart-sunburst).

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<Chart.Root>
	<Chart.Title>Energy per year</Chart.Title>
	<Chart.Plot>
		<Chart.Icicle data={rows} key="id" parent="in" value="energy" />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.DataTable />
</Chart.Root>
```

Each row is a node, with a key and the key of its parent. A row without a parent is on the top level. The value of a parent is the sum of its children.

## Direction

`orientation="horizontal"` puts the levels from the left to the right. The labels then have more room when the tree has few levels.

## Keyboard

`ArrowDown` moves to the first child, and `ArrowUp` moves to the parent. `ArrowRight` and `ArrowLeft` move to the next or the previous node with the same parent. `Home` and `End` move to the first and the last node.

## Accessibility

The name of a node has its path, its value and its share of the total: "Kitchen / Oven, kWh 310, 13.5%". The labels are hidden from assistive technology.

## Styles

| Element | Attribute | When |
| --- | --- | --- |
| Group of the mark | `data-mark` | Always. The value is `icicle`. |
| Group of the mark | `data-orientation` | Always: `horizontal` or `vertical`. |
| Node | `data-category` | Always. The value is the name of its top level node. |
| Node | `data-depth` | Always. The value is its level, from 0. |
| Group of the labels | `data-icicle-labels` | `labels` is not `false`. |


The nodes also have the attributes of all of the points: `data-point`, `data-focused`, `data-focus-visible` and `data-selected`.

## API reference

<ApiReference api={api} />
