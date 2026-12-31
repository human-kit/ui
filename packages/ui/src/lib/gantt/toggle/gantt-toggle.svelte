<script lang="ts">
	import { cn } from '../../utils/cn.js';
	import { useGanttContext } from '../root/context.js';
	import type { GanttToggleProps } from '../types.js';

	/**
	 * Gantt.Toggle — the icon that opens and closes a group with the pointer. The row has the state and
	 * the keys for a screen reader. In a row that is not a group, it only takes its place.
	 */
	let {
		row,
		children,
		class: className = '',
		style = '',
		...restProps
	}: GanttToggleProps = $props();

	const { classes } = useGanttContext('Gantt.Toggle');

	// The icon is 16 px. The padding gives a finger 24 px to hit, and the margin keeps its place.
	const TARGET = 'cursor:pointer;box-sizing:content-box;padding:0.25rem;margin:-0.25rem;';
</script>

<span
	{...restProps}
	aria-hidden="true"
	class={cn(classes.toggle, className)}
	style="flex:none;{row.expandable ? TARGET : 'visibility:hidden;'}{style}"
	data-gantt-toggle={row.expandable ? 'true' : undefined}
	data-expanded={row.expanded ? 'true' : undefined}
>
	{#if children}
		{@render children()}
	{:else}
		<svg
			width="16"
			height="16"
			viewBox="0 0 16 16"
			fill="none"
			stroke="currentColor"
			stroke-width="1.5"
			style="display:block;rotate:{row.expanded ? '90deg' : 'none'};"
			data-gantt-toggle-icon
		>
			<path d="M6 4l4 4-4 4" />
		</svg>
	{/if}
</span>
