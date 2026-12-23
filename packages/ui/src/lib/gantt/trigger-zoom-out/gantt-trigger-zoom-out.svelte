<script lang="ts">
	import { ButtonRoot } from '../../button/index.js';
	import { consumerPrevents } from '../../utils/compose-event-handlers.js';
	import { useGanttContext } from '../root/context.js';
	import { ZOOM_OUT } from '../root/strings.js';
	import type { GanttTriggerZoomOutProps } from '../types.js';

	/** Gantt.TriggerZoomOut — goes to the next farther scale. The middle of the chart stays in place. */
	let {
		children,
		class: className = '',
		disabled = false,
		onclick,
		...restProps
	}: GanttTriggerZoomOutProps = $props();

	const gantt = useGanttContext('Gantt.TriggerZoomOut');
	const name = $derived(gantt.text(ZOOM_OUT));
</script>

<ButtonRoot
	type="button"
	class={className}
	aria-label={children ? name : undefined}
	disabled={disabled || !gantt.nextScale(1)}
	focusableWhenDisabled
	{...restProps}
	onclick={(event) => {
		if (!consumerPrevents(onclick, event)) gantt.zoom(1);
	}}
>
	{#if children}{@render children()}{:else}{name}{/if}
</ButtonRoot>
