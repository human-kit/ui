---
title: Chart.Span
description: Chart.Span draws bars between two values — accessible Svelte range bars, waterfall charts and timelines, with keyboard support and a data table.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Timeline from './demos/timeline.svelte';
	import timelineSource from './demos/timeline.svelte?highlight';
	import api from './api.json';
</script>

# Span

`Chart.Span` draws one bar from a start value to an end value in each category. A bar of [`Chart.Bar`](/docs/chart-bar) starts at zero, and a span can start at any value. Use it for ranges, waterfall charts and timelines.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';
</script>

<Chart.Root xScale={{ type: scaleBand }}>
	<Chart.Title>Temperature by month</Chart.Title>
	<Chart.Plot>
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" />
		<Chart.Span data={months} x="month" start="coldest" end="warmest" valueLabel="Range" />
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>
```

`start` and `end` are fields of the rows, thus the mark needs the rows: give `data` to the mark. A row without its two ends has no span. Its row in the data table has the end that is there.

The end can be less than the start. The span then has `data-direction="down"`.

## Waterfall

`waterfall` changes rows with a change into rows with a start and an end. Each step starts where the step before it ends. A row with `total` starts at zero and ends at the sum.

```ts
import { waterfall } from '@human-kit/ui/chart/transforms/waterfall';

const steps = waterfall(rows, { value: 'amount', total: 'isTotal' });
```

`connectors` draws a line from the end of each span to the next one. `label` writes the text of a value: in a waterfall, the change is a better text than the two ends.

`category` puts the type of a span in `data-category`, for its color. It is not in the name of the span. Thus the `label` must also tell it, for example with a sign.

## Timeline

Categories on the y axis make horizontal spans. The ends can be dates on a time scale. Two rows with the same category are in the same band.

<Demo source={timelineSource}><Timeline /></Demo>

## Keyboard

`ArrowRight` and `ArrowLeft` move to the next or the previous span. With horizontal spans, `ArrowDown` and `ArrowUp` do this. `Home` and `End` move to the first and the last span.

## Accessibility

The name of a span has its category and its two values: "Design, Dates Jan 19, 2026 – Feb 13, 2026". `valueLabel` puts a name before the values. The connectors are hidden from assistive technology.

## Styles

| Element           | Attribute          | When                                                    |
| ----------------- | ------------------ | ------------------------------------------------------- |
| Group of the mark | `data-mark`        | Always. The value is `span`.                            |
| Group of the mark | `data-orientation` | Always. The value is `vertical` or `horizontal`.        |
| Span              | `data-direction`   | Always. The value is `up`, `down` or `same`.            |
| Span              | `data-category`    | `category` gives a value for the row.                   |
| Connectors        | `data-connectors`  | `connectors` is set. One path has all of the lines.     |

The spans also have the attributes of all of the points: `data-point`, `data-focused`, `data-focus-visible` and `data-selected`.

## API reference

<ApiReference api={api} />
