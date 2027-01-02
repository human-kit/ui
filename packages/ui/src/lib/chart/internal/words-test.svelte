<script lang="ts">
	import LocaleProvider from '../../locale-provider/locale-provider.svelte';
	import * as Chart from '../index.parts.js';
	import { scaleBand } from '../scales/band.js';
	import { boxes } from '../transforms/quartiles.js';

	let {
		mark,
		locale,
		provided,
		valueLabels
	}: {
		mark: 'box' | 'violin' | 'candlestick' | 'chord';
		locale?: string;
		provided?: string;
		valueLabels?: Record<string, string>;
	} = $props();

	const rows = [1, 2, 3, 4, 5, 6, 7, 40].map((v) => ({ k: 'a', v }));
	const days = [{ k: 'a', o: 1, h: 4, l: 0, c: 2 }];
	const flows = [{ from: 'a', to: 'b', n: 3 }];
</script>

{#snippet chart()}
	{#if mark === 'chord'}
		<Chart.Root id="w" data={[]} {locale} width={300} height={200} aria-label="Chart">
			<Chart.Plot>
				<Chart.Chord data={flows} source="from" target="to" value="n" {valueLabels} />
			</Chart.Plot>
			<Chart.Tooltip />
			<Chart.DataTable />
		</Chart.Root>
	{:else}
		<Chart.Root
			id="w"
			data={[] as { k: string; v: number; c: number }[]}
			x="k"
			y={mark === 'candlestick' ? 'c' : 'v'}
			xScale={{ type: scaleBand }}
			{locale}
			width={300}
			height={200}
			aria-label="Chart"
		>
			<Chart.Plot>
				{#if mark === 'box'}
					<Chart.Box data={boxes(rows, { by: 'k', value: 'v' })} x="group" {valueLabels} />
				{:else if mark === 'violin'}
					<Chart.Violin data={rows} x="k" y="v" {valueLabels} />
				{:else}
					<Chart.Candlestick data={days} x="k" y="c" open="o" high="h" low="l" {valueLabels} />
				{/if}
			</Chart.Plot>
			<Chart.Tooltip />
			<Chart.DataTable />
		</Chart.Root>
	{/if}
{/snippet}

{#if provided}
	<LocaleProvider locale={provided}>{@render chart()}</LocaleProvider>
{:else}
	{@render chart()}
{/if}
