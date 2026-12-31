<script lang="ts">
	import { cn } from '../../utils/cn.js';
	import { useSchedulerContext } from '../root/context.js';
	import type { SchedulerEventProps } from '../types.js';

	/**
	 * Scheduler.Event — one event on the screen. Put it in the `event` snippet of the root. The view
	 * gives it its place, and the root listens for its pointer and its keys.
	 */
	let {
		item,
		children,
		class: className = '',
		style = '',
		...restProps
	}: SchedulerEventProps = $props();

	const scheduler = useSchedulerContext('Scheduler.Event');
	const { classes } = scheduler;

	const id = $derived(item.event.id);
	const pending = $derived(scheduler.pending.has(id));
	const editable = $derived(
		item.view !== 'agenda' && !scheduler.props.readonly && !item.event.disabled && !pending
	);
	const dragging = $derived(!item.preview && scheduler.draft?.source?.event?.id === id);
	// A block of a month has no edge to pull: it holds the time of one day.
	const resizable = $derived(
		editable && !item.preview && (item.bar || item.view === 'day' || item.view === 'week')
	);
	// A finger taps or holds an event to select it. Until then its edges are part of its body, and a
	// swipe on them scrolls. A mouse and a pen do not wait.
	const active = $derived(resizable && scheduler.handlesId === id);
	// A mouse and a pen get the edges when they come over the event, and a press finds them also
	// when it comes before: the root builds them for the press. A finger gets them when active.
	const edges = $derived(resizable && (active || scheduler.edges.id === String(id)));
	// A handle is no more than a quarter of the event: the body stays free to move it, also for a
	// short event. An active handle is 1.5rem in the event at the most, and a third of it at the most.
	// It leaves 24px of the event free, or all of a shorter one. It goes 0.5rem outside of the event
	// too, and farther when its part in the event is small, thus a finger can hit it.
	// The handles of the event that a finger holds must be over the events near it, also when your CSS
	// puts them over one another. Only the handles go up, and not the body: an event that is over this
	// one stays visible and the finger can reach it. The event gives up its own z-index, thus its
	// handles are not in a stacking context. The month view has no stacking context of its own: it
	// keeps its order.
	const lifted = $derived(active && item.view !== 'month');
	const INNER = 'max(0px,min(1.5rem,33.34%,50% - 12px))';
	const OUT = `max(0.5rem,1rem - ${INNER})`;
	const outside = $derived(active ? `calc(-1 * ${OUT})` : '0');
	const handle = $derived(
		`position:absolute;${lifted ? 'z-index:1000;' : ''}${active || scheduler.pointer === 'pen' ? 'touch-action:none;' : ''}` +
			`cursor:${item.bar ? 'ew' : 'ns'}-resize;` +
			(item.bar
				? `inset-block:0;width:${active ? `calc(${INNER} + ${OUT})` : 'min(var(--scheduler-resize-size,0.5rem),25%)'};`
				: `inset-inline:0;height:${active ? `calc(${INNER} + ${OUT})` : 'min(var(--scheduler-resize-size,0.375rem),25%)'};`)
	);
	// A long press must not select the text of an event, or open the menu of the system. The mouse
	// keeps the text that it can select.
	const held = $derived(scheduler.pointer !== 'mouse' && editable && !item.preview);
</script>

<div
	{...restProps}
	role={item.preview ? undefined : 'button'}
	tabindex={item.preview ? undefined : -1}
	aria-label={item.preview ? undefined : item.label}
	aria-hidden={item.preview ? 'true' : undefined}
	aria-describedby={editable && !item.preview ? scheduler.instructionsId : undefined}
	class={cn(classes.event, className)}
	style="{item.style}{item.preview ? 'pointer-events:none;' : ''}{held
		? '-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;'
		: ''}{lifted ? 'z-index:auto;' : ''}{style}"
	data-scheduler-event="true"
	data-event-id={id}
	data-column={item.column}
	data-view={item.view}
	data-bar={item.bar ? 'true' : undefined}
	data-continues-before={item.continuesBefore ? 'true' : undefined}
	data-continues-after={item.continuesAfter ? 'true' : undefined}
	data-preview={item.preview ? 'true' : undefined}
	data-invalid={item.preview && scheduler.draft?.valid === false ? 'true' : undefined}
	data-dragging={dragging ? 'true' : undefined}
	data-dropped={!item.preview && scheduler.dropped.has(id) ? 'true' : undefined}
	data-pending={pending ? 'true' : undefined}
	data-disabled={item.event.disabled ? 'true' : undefined}
	data-editable={editable ? 'true' : undefined}
	data-resizable={resizable ? 'true' : undefined}
	data-handles-active={active ? 'true' : undefined}
>
	{#if children}
		{@render children()}
	{:else}
		<span class={classes.eventTitle} data-scheduler-event-title>{item.event.title}</span>
		<span class={classes.eventTime} data-scheduler-event-time>{item.timeText}</span>
	{/if}
	{#if edges}
		{#if !item.continuesBefore}
			<span
				class={classes.resizeHandle}
				data-scheduler-resize="start"
				style="{handle}{item.bar ? `inset-inline-start:${outside};` : `top:${outside};`}"
			></span>
		{/if}
		{#if !item.continuesAfter}
			<span
				class={classes.resizeHandle}
				data-scheduler-resize="end"
				style="{handle}{item.bar ? `inset-inline-end:${outside};` : `bottom:${outside};`}"
			></span>
		{/if}
	{/if}
</div>
