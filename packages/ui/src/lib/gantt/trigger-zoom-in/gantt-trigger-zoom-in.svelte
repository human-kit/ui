<script lang="ts">
	import { ButtonRoot } from '../../button/index.js';
	import { useGanttContext } from '../root/context.js';
	import { ZOOM_IN } from '../root/strings.js';
	import type { GanttTriggerZoomInProps } from '../types.js';

	/** Gantt.TriggerZoomIn — goes to the next nearer scale. The middle of the chart stays in place. */
	let {
		children,
		class: className = '',
		disabled = false,
		...restProps
	}: GanttTriggerZoomInProps = $props();

	const gantt = useGanttContext('Gantt.TriggerZoomIn');
	const name = $derived(gantt.text(ZOOM_IN));
</script>

<ButtonRoot
	type="button"
	class={className}
	aria-label={children ? name : undefined}
	disabled={disabled || !gantt.nextScale(-1)}
	focusableWhenDisabled
	onclick={() => gantt.zoom(-1)}
	{...restProps}
>
	{#if children}{@render children()}{:else}{name}{/if}
</ButtonRoot>
