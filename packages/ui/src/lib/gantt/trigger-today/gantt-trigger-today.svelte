<script lang="ts">
	import { ButtonRoot } from '../../button/index.js';
	import { consumerPrevents } from '../../utils/compose-event-handlers.js';
	import { TODAY } from '../../internal/timeline/strings.js';
	import { useGanttContext } from '../root/context.js';
	import type { GanttTriggerTodayProps } from '../types.js';

	/** Gantt.TriggerToday — brings the current time to the middle of the chart. */
	let { children, class: className = '', onclick, ...restProps }: GanttTriggerTodayProps = $props();

	const gantt = useGanttContext('Gantt.TriggerToday');
</script>

<ButtonRoot
	type="button"
	class={className}
	{...restProps}
	onclick={(event) => {
		if (!consumerPrevents(onclick, event)) gantt.goToday();
	}}
>
	{#if children}{@render children()}{:else}{gantt.text(TODAY)}{/if}
</ButtonRoot>
