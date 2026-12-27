---
title: Chart.Violin
description: Chart.Violin draws violin plots — accessible Svelte charts of how the values of each category spread, with the median and the quartiles in each name.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Ridgeline from './demos/ridgeline.svelte';
	import ridgelineSource from './demos/ridgeline.svelte?highlight';
	import api from './api.json';
</script>

# Violin

`Chart.Violin` draws a shape for each category. The shape is wide where many values are near. Use it when a [box plot](/docs/chart-box) hides the form of the data, for example a group with two peaks.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<Chart.Root data={people} x="age" y="sleep" xScale={{ type: scaleBand }}>
	<Chart.Title>Hours of sleep by age</Chart.Title>
	<Chart.Plot>
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" />
		<Chart.Violin />
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>
```

The rows are the values: one row for each value. The mark makes the groups, the curves and the numbers.

## The curve

The curve goes from the lowest to the highest value. The line across it is the median. All of the violins have one scale for their width, thus a small group and a large group are easy to compare.

`bandwidth` sets how smooth the curve is, in the unit of the values. A small value shows each peak. A large value makes one smooth hill. Without it, each category gets one from its number of values and their spread.

A curve needs many values. For fewer than about ten values, show the values with a [dot mark](/docs/chart-dot).

## Horizontal violins

Categories on the y axis make horizontal violins. Give the band scale to the y axis.

## Ridgeline chart

`side` draws only one side of each violin. With horizontal violins and a `size` above 1, each curve goes over the one before. This makes a ridgeline chart. Use it to compare many categories in a small height.

<Demo source={ridgelineSource}><Ridgeline /></Demo>

The first curve goes above its band, thus give the root a larger top margin. The curves need a fill that is not transparent, because each one covers a part of the one behind it.

## Keyboard

`ArrowRight` and `ArrowLeft` move to the next or the previous violin. With horizontal violins, `ArrowDown` and `ArrowUp` do this. `Home` and `End` move to the first and the last violin.

## Accessibility

The name of a violin has its numbers: "Under 30, Median 7.5, Quartiles 6.3 – 8.8, Range 5 – 10, Values 15". The data table has the same numbers in columns.

The words of the numbers follow the `locale` of the chart. Without it, they follow the locale of `LocaleProvider`. There are words for English, Spanish, Portuguese, French, German and Italian. `valueLabels` changes them.

## Styles

| Element           | Attribute          | When                                             |
| ----------------- | ------------------ | ------------------------------------------------ |
| Group of the mark | `data-mark`        | Always. The value is `violin`.                   |
| Group of the mark | `data-orientation` | Always. The value is `vertical` or `horizontal`. |
| Group of the mark | `data-side` | Always. The value is `both`, `start` or `end`. |

A violin is one path with a stroke and without a fill. Give it a CSS `fill` to fill the shape.

The violins also have the attributes of all of the points: `data-point`, `data-focused`, `data-focus-visible` and `data-selected`.

## API reference

<ApiReference api={api} />
