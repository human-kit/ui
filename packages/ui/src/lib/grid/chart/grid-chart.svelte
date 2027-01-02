<script lang="ts">
	/**
	 * The chart of a grid, with its settings. It can be anywhere in the application: give it the handle
	 * of the grid. The dialog of the grid and the side bar show the same part.
	 */
	import type { HTMLAttributes } from 'svelte/elements';
	import { apiOf } from '../link.js';
	import type { GridChartApi } from './index.js';
	import ChartPanel from './chart-panel.svelte';

	let {
		grid,
		height = 320,
		settings = true,
		class: className = '',
		...rest
	}: {
		/** The handle of a grid with `charting`, from `gridFor`. */
		grid: { readonly chart?: Pick<GridChartApi, 'set'> };
		/** The height of the plot with its axes, in pixels. */
		height?: number;
		/** `false` shows the chart only, without the controls. */
		settings?: boolean;
	} & HTMLAttributes<HTMLDivElement> = $props();

	const api = $derived(apiOf(grid)?.chart as GridChartApi | undefined);
</script>

{#if api}
	<ChartPanel {...rest} class={className} controller={api.controller} {height} {settings} />
{:else if !apiOf(grid)}
	<!-- On the server and until the mount: the same box, so nothing moves when the chart arrives. The height is in
		the element, because the styles of the panel can come later. It is the one of `.hkg-gc`. -->
	<div
		{...rest}
		class={['hkg-gc', className]}
		style:min-height="calc({height}px + var(--hkg-gc-room, 28px))"
		style:box-sizing="border-box"
		data-settings={settings ? '' : undefined}
		data-pending
		aria-hidden="true"
	></div>
{/if}
