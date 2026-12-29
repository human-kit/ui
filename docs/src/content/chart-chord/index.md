---
title: Chart.Chord
description: Chart.Chord draws the flow between the nodes of a circle — an accessible Svelte chord diagram with arrow keys that go around the circle and a data table.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import api from './api.json';
</script>

# Chord

`Chart.Chord` puts nodes around a circle, and draws a ribbon for each link between two nodes. Use it when each node can send to each other node, for example people who move between regions. When the flow has one direction, use a [Sankey](/docs/chart-sankey).

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<Chart.Root height={320}>
	<Chart.Title>People who moved to a different region</Chart.Title>
	<Chart.Plot>
		<Chart.Chord data={moves} source="from" target="to" value="people" />
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>
```

Each row is a link, as in a Sankey. The nodes come from the names in `source` and `target`, in the order of the data. The chart needs no scales and no axes.

## Layout

The arc of a node is as long as the sum of the amounts that go out and that come in. A ribbon has the same width at its two ends, and all of the ribbons use one scale.

- Two nodes can have a ribbon for each direction.
- A row with the same node in `source` and `target` makes a ribbon from the node to itself.
- A row without an amount above zero has no ribbon.

`nodeWidth` is the thickness of the ring, and `padding` is the space between two nodes on it.

The labels need space around the circle. With long names, the circle is smaller, to half of its radius at most. A name that does not fit then is hidden. For very long names in a narrow chart, write a short text with a `labels` function.

## Keyboard

| Key                       | On a node                                     | On a link                                     |
| ------------------------- | --------------------------------------------- | --------------------------------------------- |
| `ArrowRight`, `ArrowLeft` | Moves to the next or the previous node.       | Moves to a different link of the same source. |
| `ArrowDown`               | Moves to its first link that goes out.        | Moves to the node at the end.                 |
| `ArrowUp`                 | Stays on the node.                            | Moves to the node at the start.               |
| `Enter`, `Space`          | Selects the node.                             | Selects the link.                             |

From a node that only receives, `ArrowDown` moves to its first link that comes in. `Home` moves to the first node, and `End` moves to the last link. The chart is one tab stop.

## Accessibility

The name of a link has its two nodes and its amount: "North → Coast, Thousands 26". The name of a node has its two amounts: "North, Out 68, In 18". The data table has one row for each link.

The words of the numbers follow the `locale` of the chart. Without it, they follow the locale of `LocaleProvider`. There are words for English, Spanish, Portuguese, French, German and Italian. `valueLabels` changes them.

## Styles

| Element           | Attribute          | When                                                    |
| ----------------- | ------------------ | ------------------------------------------------------- |
| Group of the mark | `data-mark`        | Always. The value is `chord`.                           |
| Group of links    | `data-links`       | Always.                                                 |
| Group of nodes    | `data-nodes`       | Always.                                                 |
| Node              | `data-category`    | Always. The value is the name of the node.              |
| Link              | `data-category`    | Always. The value is the name of the node at its start. |
| Group of labels   | `data-node-labels` | `labels` is set.                                        |

Give each node and its links one color with `data-category`. Give the links a low `opacity`, thus the ribbons that cross stay visible. The nodes and the links also have the attributes of all of the points: `data-point`, `data-focused`, `data-focus-visible` and `data-selected`.

## API reference

<ApiReference api={api} />
