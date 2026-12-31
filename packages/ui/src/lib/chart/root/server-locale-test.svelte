<script lang="ts">
	import * as Chart from '../index.parts.js';
	import { scaleTime } from '../scales/time.js';
	import LocaleProvider from '../../locale-provider/locale-provider.svelte';

	let { locale, provided }: { locale?: string; provided?: string } = $props();
	const data = [
		{ month: new Date(Date.UTC(2026, 4, 1)), sales: 1000 },
		{ month: new Date(Date.UTC(2026, 5, 1)), sales: 5000 }
	];
</script>

{#snippet chart()}
	<Chart.Root
		{data}
		x="month"
		y="sales"
		{locale}
		xScale={{ type: scaleTime }}
		xFormat={{ month: 'long', timeZone: 'UTC' }}
		aria-label="Sales"
	>
		<Chart.Plot>
			<Chart.Axis position="bottom" />
			<Chart.Axis position="left" />
			<Chart.Line />
		</Chart.Plot>
	</Chart.Root>
{/snippet}

{#if provided}
	<LocaleProvider locale={provided}>{@render chart()}</LocaleProvider>
{:else}
	{@render chart()}
{/if}
