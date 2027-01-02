<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { useChartContext } from '../root/context.js';
	import type { ChartColorLegendProps } from '../types.js';

	let { children, class: className = '', ...restProps }: ChartColorLegendProps = $props();

	const ctx = useChartContext('Chart.ColorLegend');
	if (!browser) ctx.server?.list();
	const steps = $derived(ctx.marks.find((mark) => mark.steps)?.steps?.() ?? []);
</script>

<!-- The names of the cells give their values, thus the legend is decoration. -->
{#if steps.length}
	<ul class={className} aria-hidden="true" data-color-legend="" {...restProps}>
		{#each steps as step (step.step)}
			<li
				data-step={step.step}
				style="--value:{Math.round(step.value * 1000) / 1000}"
				data-legend-item=""
			>
				{#if children}
					{@render children(step)}
				{:else}
					<span data-swatch=""></span>
					{step.label}
				{/if}
			</li>
		{/each}
	</ul>
{/if}
