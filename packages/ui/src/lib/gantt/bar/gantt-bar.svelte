<script lang="ts">
	import { cn } from '../../utils/cn.js';
	import { useGanttContext } from '../root/context.js';
	import type { GanttBarProps } from '../types.js';

	/**
	 * Gantt.Bar — one task on the screen. Put it in the `bar` snippet of the chart. The chart gives it
	 * its place, and it listens for its pointer and its keys.
	 */
	let { item, children, class: className = '', style = '', ...restProps }: GanttBarProps = $props();

	const gantt = useGanttContext('Gantt.Bar');
	const { classes } = gantt;

	const id = $derived(item.task.id);
	const pending = $derived(gantt.pending.has(id));
	const editable = $derived(
		!gantt.props.readonly && !item.summary && !item.task.disabled && !pending
	);
	const dragging = $derived(!item.preview && gantt.draft?.source.entry.event!.id === id);
	const progress = $derived(
		item.progress === undefined ? undefined : Math.max(0, Math.min(100, item.progress))
	);
	const placement = $derived(
		item.style +
			(progress === undefined ? '' : `--gantt-progress:${progress}%;`) +
			(item.preview ? 'pointer-events:none;' : '')
	);
	const handle =
		'position:absolute;inset-block:0;width:var(--gantt-resize-size,0.5rem);touch-action:none;cursor:ew-resize;';
</script>

<div
	{...restProps}
	role={item.preview ? undefined : 'button'}
	tabindex={item.preview ? undefined : gantt.stop?.task === id ? 0 : -1}
	aria-label={item.preview ? undefined : item.label}
	aria-hidden={item.preview ? 'true' : undefined}
	aria-describedby={editable && !item.preview ? gantt.instructionsId : undefined}
	class={cn(classes.bar, className)}
	style="box-sizing:border-box;{placement}{style}"
	data-gantt-bar="true"
	data-task-id={id}
	data-milestone={item.milestone ? 'true' : undefined}
	data-summary={item.summary ? 'true' : undefined}
	data-complete={progress === 100 ? 'true' : undefined}
	data-preview={item.preview ? 'true' : undefined}
	data-invalid={item.preview && gantt.draft?.valid === false ? 'true' : undefined}
	data-dragging={dragging ? 'true' : undefined}
	data-dropped={!item.preview && gantt.dropped.has(id) ? 'true' : undefined}
	data-pending={pending ? 'true' : undefined}
	data-disabled={item.task.disabled ? 'true' : undefined}
	data-editable={editable ? 'true' : undefined}
>
	{#if children}
		{@render children()}
	{:else if !item.milestone}
		<span class={classes.barTitle} data-gantt-bar-title>{item.task.title}</span>
	{/if}
	{#if editable && !item.preview && !item.milestone}
		<span
			class={classes.resizeHandle}
			data-gantt-resize="start"
			style="{handle}inset-inline-start:0;"
		></span>
		<span class={classes.resizeHandle} data-gantt-resize="end" style="{handle}inset-inline-end:0;"
		></span>
	{/if}
</div>
