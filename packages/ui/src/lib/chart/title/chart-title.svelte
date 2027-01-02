<script lang="ts">
	import { untrack } from 'svelte';
	import { useChartContext } from '../root/context.js';
	import type { ChartTitleProps } from '../types.js';

	let { children, id: idProp, class: className = '', ...restProps }: ChartTitleProps = $props();

	const ctx = useChartContext('Chart.Title');
	// The plot and the data table take their name from this id.
	const id = $derived(idProp ?? `chart-${ctx.instanceId}-title`);
	ctx.titleId = untrack(() => id);
	$effect(() => {
		const shown = id;
		ctx.titleId = shown;
		return () => {
			if (ctx.titleId === shown) ctx.titleId = null;
		};
	});
</script>

<!-- Chart.Title is always a child of the <figure> of Chart.Root. -->
<!-- svelte-ignore a11y_figcaption_parent -->
<figcaption {id} class={className} {...restProps}>{@render children?.()}</figcaption>
