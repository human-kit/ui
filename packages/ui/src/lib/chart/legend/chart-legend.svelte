<script lang="ts">
	import type { ChartSymbol } from '../internal/symbol.js';
	import { useChartContext } from '../root/context.js';
	import type { ChartLegendProps } from '../types.js';

	let { children, class: className = '', ...restProps }: ChartLegendProps = $props();

	const ctx = useChartContext('Chart.Legend');
	// The names in the order of the marks, without duplicates, with the shape of the first mark that
	// gives the series one. One series without a name has nothing to show. A mark of parts of a
	// whole gives its categories, in the order of its parts.
	const items = $derived.by(() => {
		type Item = { name: string; shape?: { name: ChartSymbol; d: string }; category?: boolean };
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a scratch map for one pass.
		const out = new Map<string, Item>();
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a scratch map for one pass.
		const categories = new Map<string, Item>();
		for (const mark of ctx.marks) {
			mark.read().forEach((s, i) => {
				const { name } = s;
				if (mark.share) {
					for (const { x } of s.points) categories.set(`${x}`, { name: `${x}`, category: true });
				} else if (name) out.set(name, { name, shape: out.get(name)?.shape ?? mark.symbol?.(i) });
			});
		}
		return [...out.values(), ...categories.values()];
	});
</script>

<!-- The names of the points also give the series, thus the legend is decoration. -->
{#if items.length}
	<ul class={className} aria-hidden="true" data-legend="" {...restProps}>
		{#each items as item, index (item.name)}
			<li
				data-series={item.category ? undefined : item.name}
				data-category={item.category ? item.name : undefined}
				data-symbol={item.shape?.name}
				data-legend-item=""
			>
				{#if children}
					{@render children({ name: item.name, index, symbol: item.shape?.name })}
				{:else}
					<span data-swatch="">
						{#if item.shape}<svg width="12" height="12" viewBox="-6 -6 12 12"
								><path d={item.shape.d} fill="currentColor" /></svg
							>{/if}
					</span>
					{item.name}
				{/if}
			</li>
		{/each}
	</ul>
{/if}
