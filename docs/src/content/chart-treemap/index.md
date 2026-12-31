---
title: Chart.Treemap
description: Chart.Treemap draws a hierarchy as nested tiles — an accessible Svelte treemap with arrow keys for parents and children, labels, a tooltip and a data table.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import api from './api.json';
</script>

# Treemap

`Chart.Treemap` draws a hierarchy as tiles in tiles. The area of a tile is in proportion to its value. Use it for many parts of a whole, when a pie has too many slices.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<Chart.Root>
	<Chart.Title>Cost by service</Chart.Title>
	<Chart.Plot>
		<Chart.Treemap data={services} key="id" parent="parentId" value="cost" label="name" />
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

## Tiles and labels

The tiles are as near to a square as possible, from the largest to the smallest. `padding` is the space between them. A small padding makes the areas a little smaller than the proportion.

`header` is the height of the space for the name of a parent. A label shows only when it fits in its tile. `labels` can be a function that writes a different text.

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

| Element           | Attribute         | When                                                      |
| ----------------- | ----------------- | --------------------------------------------------------- |
| Group of the mark | `data-mark`       | Always. The value is `treemap`.                           |
| Tile              | `data-category`   | Always. The value is the name of its top level node.      |
| Tile              | `data-depth`      | Always. The top level has the depth 0.                    |
| Group of labels   | `data-tile-labels` | `labels` is set.                                         |
| Label             | `data-tile-label` | Always. The value is `parent` or `leaf`.                  |

A label also has the `data-category` and the `data-depth` of its tile. The legend has the `data-category` of the top level.


The tiles also have the attributes of all of the points: `data-point`, `data-focused`, `data-focus-visible` and `data-selected`.

## API reference

<ApiReference api={api} />
