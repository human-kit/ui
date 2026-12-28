---
title: Sparkline
description: A small accessible Svelte chart in a line of text or in a table cell, with a summary for screen readers, one scale for a column, and a cell renderer for long lists.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Cells from './demos/cells.svelte';
	import cellsSource from './demos/cells.svelte?highlight';
	import Full from './demos/popover.svelte';
	import fullSource from './demos/popover.svelte?highlight';
	import api from './api.json';
</script>

# Sparkline

A sparkline is a small chart in one line of text or in one cell. It has no axis and no legend, and it needs no `Chart.Root`. Use it to show the shape of a series next to its number.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<script lang="ts">
	import { Sparkline } from '@human-kit/ui/chart/sparkline';
</script>

<Sparkline values={history} x="day" y="close" markers={['min', 'max', 'last']} />
<Sparkline values={[3, 5, 4, 8]} type="column" />
```

`values` are numbers, or objects with a numeric field. The types come from the values. A field that does not exist and a field of text do not compile. `null`, `undefined` and `NaN` make a gap.

The types are `line`, `area`, `column`, `bar` and `win-loss`. `baseline` draws a line at zero or at a value, `band` shades a range and `markers` shows the first, last, smallest or largest point.

## Cells of a grid

A `cell` renderer draws with no component. Use it in a [DataGrid](/docs/datagrid) with thousands of cells. `sparklineCell` draws a value that is an array of numbers. `sparklineCellFor` draws a field of the row.

`sparklineDomain` gets one scale for all the cells of a column. Without it, each sparkline has its own scale: you can compare shapes, but not heights. The domain has the smallest value at its bottom. For columns, add a series with one zero, as this demo does.

<Demo source={cellsSource}><Cells /></Demo>

## From a cell to a full chart

A sparkline and a [Chart](/docs/chart) use the same data with the same names. `values` is `data`, and `x`, `y`, `yScale`, `xFormat`, `yFormat` and `locale` are the same. This demo shows the full chart in a [Popover](/docs/popover).

<Demo source={fullSource}><Full /></Demo>

- In a grid, give the column of a button `interactive: true`. Then the keyboard can get to it.
- `Chart.Root` rounds its scale to round ticks. Give `nice: false` to the chart to get the scale of the sparkline.
- A sparkline has one series. It has no `series` prop.

## Accessibility

- A sparkline is an image. Its name is a summary: the first value, the last value, the smallest, the largest and the trend.
- A `win-loss` sparkline counts the wins, the losses and the ties.
- A tooltip shows on hover. In a grid, it also shows on the cell that has the focus, and `Escape` closes it.
- A sparkline gets no focus. Give `focusable` to a sparkline that stands alone.
- With forced colors, all the parts use the colors of the system.

## Styles

A sparkline sets no color. Each part draws with `currentColor`, and has the `data-*` attributes of the marks of the chart.

```css
.prices [data-line] {
	stroke-width: 2;
}
.prices [data-area] {
	opacity: 0.2;
}
.prices [data-negative] {
	color: #c2410c;
}
```

## API reference

<ApiReference api={api} />
