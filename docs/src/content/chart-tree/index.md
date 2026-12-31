---
title: Chart.Tree
description: Chart.Tree draws the nodes of a hierarchy and the links between them — an accessible Svelte tree diagram and organization chart with arrow keys.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import api from './api.json';
</script>

# Tree

`Chart.Tree` draws the nodes of a hierarchy, with a link from each parent to its children. Use it when the relation is more important than a value: an organization, a decision or a classification.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<Chart.Root>
	<Chart.Title>The teams of a museum</Chart.Title>
	<Chart.Plot>
		<Chart.Tree data={teams} key="id" parent="of" />
	</Chart.Plot>
	<Chart.DataTable />
</Chart.Root>
```

Each row is a node, with a key and the key of its parent. A row without a parent is on the top level.

`value` is optional. Without it, the nodes are in the order of the data. With it, the largest child comes first, and the names, the tooltip and the table have the values.

## Direction

`orientation="vertical"` puts the levels from the top down. The nodes without children then share the width of the plot, thus only short names fit. In a horizontal tree, the names of the last level have the space of the longest one, up to 40% of the width.

In a horizontal tree, a name that is longer than its space ends with "…". A name with no room for four letters is hidden, and so is each name without room in a vertical tree. The tooltip and the accessible name always have the full name.

## Keyboard

`ArrowDown` moves to the first child, and `ArrowUp` moves to the parent. `ArrowRight` and `ArrowLeft` move to the next or the previous node with the same parent. `Home` and `End` move to the first and the last node.

## Accessibility

The name of a node has its path: "Museum / Collection / Drawings". The links and the labels are hidden from assistive technology.

## Styles

| Element             | Attribute          | When                                                     |
| ------------------- | ------------------ | -------------------------------------------------------- |
| Group of the mark   | `data-mark`        | Always. The value is `tree`.                             |
| Group of the mark   | `data-orientation` | Always: `horizontal` or `vertical`.                      |
| Node                | `data-category`    | Always. The value is the name of its top level node.     |
| Node                | `data-depth`       | Always. The value is its level, from 0.                  |
| Group of the links  | `data-tree-links`  | Always. Each path has the `data-category` of its branch. |
| Group of the labels | `data-tree-labels` | `labels` is not `false`.                                 |

The nodes have a fill, and the links have a stroke.

The nodes also have the attributes of all of the points: `data-point`, `data-focused`, `data-focus-visible` and `data-selected`.

## API reference

<ApiReference api={api} />
