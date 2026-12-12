<script lang="ts">
	import { untrack } from 'svelte';
	import { getChartContext } from './context.js';

	// A part that asks for space on the right like an axis whose last label hangs past the plot
	// only at some tick counts: the space it needs flips with the width of the plot, and the width
	// of the plot flips with the space. A real axis does this when one more pixel of margin drops a
	// tick and the new last tick no longer sits at the end of the range.
	let { wide, narrow, threshold }: { wide: number; narrow: number; threshold: number } = $props();

	// Without a root (the server sweep of the harnesses renders each one alone), it does nothing.
	const ctx = getChartContext();
	const registration = untrack(() => ctx?.reserve({ right: narrow }));
	$effect(() => registration?.unregister);
	$effect(() => {
		if (!ctx || !registration) return;
		const [start, end] = ctx.xScale.range;
		registration.update({ right: Math.abs(end - start) >= threshold ? wide : narrow });
	});
</script>

{#if ctx}
	<g data-test-range={ctx.xScale.range.join(',')}></g>
{/if}
