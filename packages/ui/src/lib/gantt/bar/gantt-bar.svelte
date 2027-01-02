<script lang="ts">
	import { cn } from '../../utils/cn.js';
	import { useGanttContext } from '../root/context.js';
	import type { GanttBarProps } from '../types.js';

	/**
	 * Gantt.Bar — one task on the screen. Put it in the `bar` snippet of the chart. The chart gives it
	 * its place, and it listens for its pointer and its keys.
	 */
	/** Under this width the edges that resize leave no body to move the bar. */
	const MIN_WIDTH_PX = 24;

	let { item, children, class: className = '', style = '', ...restProps }: GanttBarProps = $props();

	const gantt = useGanttContext('Gantt.Bar');
	const { classes } = gantt;

	const id = $derived(item.task.id);
	const pending = $derived(gantt.pending.has(id));
	// A narrow bar is all body: two edges would leave nothing to grab. A key or a zoom still resizes it.
	const narrow = $derived(item.width < MIN_WIDTH_PX);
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
	// A finger taps or holds a bar to select it. Until then its edges are part of its body, and a
	// swipe on them scrolls. A mouse and a pen do not wait.
	const resizable = $derived(editable && !item.preview && !item.milestone && !narrow);
	const active = $derived(resizable && gantt.handlesId === id);
	// A mouse and a pen get the edges when they come over the bar, and a press finds them also when it
	// comes before: the chart builds them for the press. A finger gets them when active.
	const edges = $derived(resizable && (active || gantt.edges.id === String(id)));
	// An active handle is 1.5rem in the bar at the most, and a third of it at the most. It leaves 24px
	// of the bar free to move it, or all of a shorter bar. It goes 0.5rem outside of the bar too, and
	// farther when its part in the bar is small, thus a finger can hit it.
	const INNER = 'max(0px,min(1.5rem,33.34%,50% - 12px))';
	const OUT = `max(0.5rem,1rem - ${INNER})`;
	const outside = $derived(active ? `calc(-1 * ${OUT})` : '0');
	const handle = $derived(
		`position:absolute;inset-block:0;cursor:ew-resize;${active || gantt.pointer === 'pen' ? 'touch-action:none;' : ''}` +
			`width:${active ? `calc(${INNER} + ${OUT})` : 'min(var(--gantt-resize-size,0.5rem),25%)'};`
	);
	// A long press must not select the text of a bar, or open the menu of the system. The mouse keeps
	// the text that it can select.
	const held = $derived(gantt.pointer !== 'mouse' && editable && !item.preview);
</script>

<div
	{...restProps}
	role={item.preview ? undefined : 'button'}
	tabindex={item.preview ? undefined : gantt.stop?.task === id ? 0 : -1}
	aria-label={item.preview ? undefined : item.label}
	aria-hidden={item.preview ? 'true' : undefined}
	aria-describedby={editable && !item.preview ? gantt.instructionsId : undefined}
	class={cn(classes.bar, className)}
	style="box-sizing:border-box;{placement}{held
		? '-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;'
		: ''}{style}"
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
	data-resizable={resizable ? 'true' : undefined}
	data-handles-active={active ? 'true' : undefined}
>
	{#if children}
		{@render children()}
	{:else if !item.milestone}
		<!-- The title stays in view when the left of the bar is under the names. The browser does it, with no work for each scroll.
		     Both values come from a custom property: a class cannot win over an inline value, and it can set the property. -->
		<span
			class={classes.barTitle}
			data-gantt-bar-title
			style="position:var(--gantt-bar-title-position,sticky);inset-inline-start:var(--gantt-bar-title-inset,var(--gantt-label-width,14rem));"
		>
			{item.task.title}
		</span>
	{/if}
	{#if edges}
		<span
			class={classes.resizeHandle}
			data-gantt-resize="start"
			style="{handle}inset-inline-start:{outside};"
		></span>
		<span
			class={classes.resizeHandle}
			data-gantt-resize="end"
			style="{handle}inset-inline-end:{outside};"
		></span>
	{/if}
</div>
