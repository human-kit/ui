---
title: Chart.RadialBar
description: Chart.RadialBar draws bars around a center — accessible Svelte radial bar charts and gauges with a track, keyboard support and a data table.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Gauge from './demos/gauge.svelte';
	import gaugeSource from './demos/gauge.svelte?highlight';
	import api from './api.json';
</script>

# RadialBar

`Chart.RadialBar` draws each bar as a part of a ring. The angle shows the value. With one row, it is a gauge.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';
</script>

<Chart.Root
	data={goals}
	x="goal"
	y="done"
	xScale={{ type: scaleBand }}
	yScale={{ domain: [0, 100] }}
>
	<Chart.Title>Goals of the week</Chart.Title>
	<Chart.Plot>
		<Chart.RadialBar />
	</Chart.Plot>
	<Chart.DataTable />
</Chart.Root>
```

The y domain goes from the angle `start` to the angle `end`. The angles are in degrees, from the top and clockwise. The first row is the outer ring, and the mark draws only the first series.

A negative value goes from zero in the other direction when the domain goes below zero. When the domain starts at zero, a negative value has no bar and no focus target. Its row stays in the data table. A development build writes a warning.

An outer bar is longer than an inner bar with the same value. Thus compare the angles, not the lengths. For an exact comparison, use [`Chart.Bar`](/docs/chart-bar).

## Gauge

Give one row, a domain and the two angles. The text in the middle is a `<text>` of your own.

<Demo source={gaugeSource}><Gauge /></Demo>

## Keyboard

`ArrowRight` and `ArrowLeft` move to the next or the previous bar. `Home` and `End` move to the first and the last bar.

## Accessibility

The name of a bar has its category and its value: "Steps, Done (%) 86". All of the ring of a bar opens its tooltip, thus a small value is also easy to point at.

## Styles

| Element           | Attribute            | When                                                 |
| ----------------- | -------------------- | ---------------------------------------------------- |
| Group of the mark | `data-mark`          | Always. The value is `radial-bar`.                   |
| Bar               | `data-category`      | Always. The value is the category.                   |
| Track             | `data-track`         | One path for the full angle of all of the rings.     |
| Group of names    | `data-radial-labels` | `labels` is `true`.                                  |

The track has the color of the text. Give it a low `opacity`.

The points also have the attributes of all of the points: `data-point`, `data-focused`, `data-focus-visible` and `data-selected`.

## API reference

<ApiReference api={api} />
