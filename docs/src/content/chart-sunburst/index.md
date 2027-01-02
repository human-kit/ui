---
title: Chart.Sunburst
description: Chart.Sunburst draws a hierarchy as rings — an accessible Svelte sunburst chart with arrow keys for parents and children, labels, a tooltip and a data table.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import api from './api.json';
</script>

# Sunburst

`Chart.Sunburst` draws a hierarchy as rings. Each level has one ring, and the children of a node are in its angle, one ring out. Use it to show the levels of a hierarchy.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<Chart.Root>
	<Chart.Title>Cost by service</Chart.Title>
	<Chart.Plot>
		<Chart.Sunburst data={services} key="id" parent="parentId" value="cost" label="name" />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>
```

The chart needs no scales and no axes.

## Data

The rows are a flat list. `key` identifies a row, and `parent` is the key of a different row. The order of the rows is not important.

- A row without a parent, or with a parent that is not in the data, is on the top level. A row for "all" is not necessary.
- The value of a parent is the sum of its children. Its own value is not used.
- A row without children needs a value of zero or more. A row with a different value is not in the chart.
- In a development build, the mark writes a warning for a duplicate key and for parents that make a loop.

## Rings and labels

`inner` is the radius of the hole, as a fraction of the radius of the chart. The rings have the same width.

A label goes along the radius, and it shows only when it fits in its slice. `labels` can be a function that writes a different text. To compare values, a [treemap](/docs/chart-treemap) or a bar chart is easier to read.

## Keyboard

| Key                       | Result                                                    |
| ------------------------- | --------------------------------------------------------- |
| `ArrowDown`               | Moves to the largest child.                               |
| `ArrowUp`                 | Moves to the parent.                                      |
| `ArrowRight`, `ArrowLeft` | Moves to the next or the previous child of the same parent. |
| `Home`, `End`             | Moves to the first or the last node.                      |
| `Enter`, `Space`          | Selects the node.                                         |

The chart is one tab stop.

## Accessibility

The name of a node has its path, its value and its share of the total: "Compute / Servers, Cost $420, 28.3%". The data table has one row for each node, with the same texts.

The color shows the top level only. The labels, the names and the table show it as text.

## Styles

| Element           | Attribute           | When                                                 |
| ----------------- | ------------------- | ---------------------------------------------------- |
| Group of the mark | `data-mark`         | Always. The value is `sunburst`.                     |
| Slice             | `data-category`     | Always. The value is the name of its top level node. |
| Slice             | `data-depth`        | Always. The top level has the depth 0.               |
| Group of labels   | `data-slice-labels` | `labels` is set.                                     |
| Label             | `data-slice-label`  | Always.                                              |

A label also has the `data-category` and the `data-depth` of its slice. The legend has the `data-category` of the top level.


The slices also have the attributes of all of the points: `data-point`, `data-focused`, `data-focus-visible` and `data-selected`.

## API reference

<ApiReference api={api} />
