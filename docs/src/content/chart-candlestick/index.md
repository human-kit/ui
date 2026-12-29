---
title: Chart.Candlestick
description: Chart.Candlestick draws candlestick and OHLC charts — accessible Svelte price charts with the four values in each name, the tooltip and the data table.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Ohlc from './demos/ohlc.svelte';
	import ohlcSource from './demos/ohlc.svelte?highlight';
	import api from './api.json';
</script>

# Candlestick

`Chart.Candlestick` draws four values of one period: the first, the highest, the lowest and the last. It is the usual chart for the price of a share.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';
</script>

<Chart.Root xScale={{ type: scaleBand }} yScale={{ zero: false }}>
	<Chart.Title>Price of a share</Chart.Title>
	<Chart.Plot>
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" />
		<Chart.Candlestick data={days} x="day" y="close" open="open" high="high" low="low" />
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>
```

The y channel gives the last value of the period. `open`, `high` and `low` are fields of the rows, thus the mark needs the rows: give `data` to the mark. A row without its four values has no candle. Its row in the data table has the values that are there.

A price does not start at zero. Set `zero: false` on the y scale, or the candles are small.

## Scale

On a band scale, each candle has one band, and a day without a row has no space. On a time scale, a weekend is a gap. Without bands, the width of a candle comes from the smallest distance between two candles.

## Shape

`shape="ohlc"` draws a line from the lowest to the highest value. The tick at the left is the first value, and the tick at the right is the last value.

<Demo source={ohlcSource}><Ohlc /></Demo>

## Keyboard

`ArrowRight` and `ArrowLeft` move to the next or the previous period. `Home` and `End` move to the first and the last period.

## Accessibility

The name of a candle has the period and the four values: "Mar 2, Open 102, High 108, Low 100, Close 106". The data table has one column for each value.

The words of the numbers follow the `locale` of the chart. Without it, they follow the locale of `LocaleProvider`. There are words for English, Spanish, Portuguese, French, German and Italian. `valueLabels` changes them.

Color alone does not show the direction. In these demos, a candle that goes down has a fill, and a candle that goes up has only a border.

## Styles

| Element           | Attribute        | When                                                               |
| ----------------- | ---------------- | ------------------------------------------------------------------ |
| Group of the mark | `data-mark`      | Always. The value is `candlestick`.                                |
| Group of the mark | `data-shape`     | Always. The value is `candle` or `ohlc`.                           |
| Candle            | `data-direction` | Always. `up` when the last value is higher than the first, `down` when it is lower, and `same` when they are equal. |

The candles also have the attributes of all of the points: `data-point`, `data-focused`, `data-focus-visible` and `data-selected`.

## API reference

<ApiReference api={api} />
