---
title: Chart recipes
description: Make sparklines, combo charts, population pyramids and bullet charts in Svelte from the parts of Chart — and find the part for each type of chart.
---

<script>
	import { Demo } from '$lib/docs/components/index.js';
	import Sparkline from './demos/sparkline.svelte';
	import sparklineSource from './demos/sparkline.svelte?highlight';
	import Combo from './demos/combo.svelte';
	import comboSource from './demos/combo.svelte?highlight';
	import Pyramid from './demos/pyramid.svelte';
	import pyramidSource from './demos/pyramid.svelte?highlight';
	import Bullet from './demos/bullet.svelte';
	import bulletSource from './demos/bullet.svelte?highlight';
</script>

# Recipes

Many types of chart are a composition of a small number of parts. This page shows some of them, and the parts for the others.

## Find a part

| To show                       | Chart                                 | Part                                                                                     |
| ----------------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------- |
| A change over time | Line, area, stream, slope, bump | [Line](/docs/chart-line), [Area](/docs/chart-area), [Stream](/docs/chart-stream) |
| A comparison                  | Bar, grouped bar, lollipop, radar, polar area| [Bar](/docs/chart-bar), [Lollipop](/docs/chart-lollipop), [Radar](/docs/chart-radar), [PolarArea](/docs/chart-polar-area)     |
| Two values of one category | Dumbbell | [Lollipop](/docs/chart-lollipop) |
| The parts of a whole          | Pie, donut, stacked bar, waffle, treemap, marimekko| [Arc](/docs/chart-arc), [Bar](/docs/chart-bar), [Waffle](/docs/chart-waffle), [Treemap](/docs/chart-treemap), [Mosaic](/docs/chart-mosaic)|
| Levels of parts | Treemap, sunburst, icicle, circles, tree | [Treemap](/docs/chart-treemap), [Sunburst](/docs/chart-sunburst), [Icicle](/docs/chart-icicle), [Pack](/docs/chart-pack), [Tree](/docs/chart-tree) |
| How values spread             | Histogram, density, box, violin, ridgeline, beeswarm | [Bar](/docs/chart-bar), [Area](/docs/chart-area), [Box](/docs/chart-box), [Violin](/docs/chart-violin), [Beeswarm](/docs/chart-beeswarm)                 |
| A relation between two values | Scatter, bubble                       | [Dot](/docs/chart-dot), [Bubble](/docs/chart-bubble)                                     |
| Rows with more than three values | Parallel coordinates | [Parallel](/docs/chart-parallel) |
| Many rows with two values | Hexbin, contour | [Hexbin](/docs/chart-hexbin), [Contour](/docs/chart-contour) |
| Values of regions | Choropleth map | [Geo](/docs/chart-geo) |
| Values on two categories      | Heatmap, calendar                     | [Cell](/docs/chart-cell)                                                                 |
| A start and an end            | Waterfall, range bar, timeline        | [Span](/docs/chart-span)                                                                 |
| An uncertain value            | Error bar, confidence band            | [Interval](/docs/chart-interval)                                                         |
| The price in a period         | Candlestick, OHLC                     | [Candlestick](/docs/chart-candlestick)                                                   |
| The stages of a process       | Funnel                                | [Funnel](/docs/chart-funnel)                                                             |
| A flow between nodes | Sankey, chord | [Sankey](/docs/chart-sankey), [Chord](/docs/chart-chord) |
| One value on a scale          | Gauge, bullet                         | [RadialBar](/docs/chart-radial-bar)                                                      |

## Sparkline

A sparkline is a small line without axes. Give the root a `width`, a `height` and small margins. The chart has no title, thus `aria-label` gives its name. `zero: false` uses all of the height for the change.

<Demo source={sparklineSource}><Sparkline /></Demo>

A sparkline next to its current value does not need a data table. Then its `aria-label` must say the period and the change, for example "Requests, last 10 days, from 31 to 57". The arrow keys still read each value.

Add a [`Chart.DataTable`](/docs/chart-data-table) when the users must compare the values. Add one also when the sparkline is the only place that shows its values.

## Combo chart

Two marks in one plot make a combo chart. The second mark has its own `y` channel, thus it needs `data`. The `name` of each mark goes in the legend, the names of the points and the data table.

<Demo source={comboSource}><Combo /></Demo>

Both marks use one y axis. Two different units need two charts, because a second axis makes a relation that the data does not have.

## Population pyramid

The bars of one series have negative values, thus they go to the left. The `xFormat` function writes each value without its sign: in the ticks, in the names, in the tooltip and in the data table.

<Demo source={pyramidSource}><Pyramid /></Demo>

## Bullet chart

A bullet chart compares a value with its target. The bar is the value, and a dot mark with a different shape is the target.

<Demo source={bulletSource}><Bullet /></Demo>

When all of the bars have the same target, use [Rule](/docs/chart-rule). It draws one line, and it can add "above target" to the name of each point.
