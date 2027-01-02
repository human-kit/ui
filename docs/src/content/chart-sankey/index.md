---
title: Chart.Sankey
description: Chart.Sankey draws the flow between the nodes of a process — an accessible Svelte Sankey diagram with arrow keys that follow the flow and a data table.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import api from './api.json';
</script>

# Sankey

`Chart.Sankey` draws nodes in columns, and a band for each link between two nodes. The thickness of a band shows its amount. Use it to show where an amount comes from and where it goes.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<Chart.Root height={300}>
	<Chart.Title>Energy, from the source to the use</Chart.Title>
	<Chart.Plot>
		<Chart.Sankey data={links} source="from" target="to" value="energy" />
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>
```

Each row is a link. The nodes come from the names in `source` and `target`, thus there is no list of nodes. The chart needs no scales and no axes.

## Layout

A node is in the column after the last node that flows into it. A node without an exit is in the last column. All of the bands use one scale, thus you can compare two bands anywhere in the chart.

The value of a node is the larger one of the amount that comes in and the amount that goes out. When the two are not equal, a part of the node has no band.

- A row without an amount above zero has no link.
- Two rows with the same nodes make two bands.
- A link that makes a loop is not in the chart. In a development build, the mark writes a warning. For a flow with loops, use a [chord](/docs/chart-chord).

`nodeWidth` is the width of a node, and `padding` is the space between two nodes of a column.

## Keyboard

| Key                    | On a node                                    | On a link                                     |
| ---------------------- | -------------------------------------------- | --------------------------------------------- |
| `ArrowRight`           | Moves to its largest link that goes out.     | Moves to the node at the end.                 |
| `ArrowLeft`            | Moves to its largest link that comes in.     | Moves to the node at the start.               |
| `ArrowUp`, `ArrowDown` | Moves to a different node of the same column. | Moves to a different link of the same source. |
| `Enter`, `Space`       | Selects the node.                            | Selects the link.                             |

`Home` moves to the first node, and `End` moves to the last link. The chart is one tab stop.

## Accessibility

The name of a link has its two nodes and its amount: "Solar → Grid, GWh 180". The name of a node has its own amount: "Grid, GWh 550". The data table has one row for each link.

## Styles

| Element           | Attribute          | When                                                        |
| ----------------- | ------------------ | ----------------------------------------------------------- |
| Group of the mark | `data-mark`        | Always. The value is `sankey`.                              |
| Group of links    | `data-links`       | Always.                                                     |
| Group of nodes    | `data-nodes`       | Always.                                                     |
| Node              | `data-category`    | Always. The value is the name of the node.                  |
| Link              | `data-category`    | Always. The value is the name of the node at its start.     |
| Group of labels   | `data-node-labels` | `labels` is set.                                            |

Give the links a low `opacity`, thus the bands that cross stay visible. The nodes and the links also have the attributes of all of the points: `data-point`, `data-focused`, `data-focus-visible` and `data-selected`.

## API reference

<ApiReference api={api} />
