<script lang="ts">
	import { ButtonRoot } from '../../button/index.js';
	import { consumerPrevents } from '../../utils/compose-event-handlers.js';
	import { useSchedulerContext } from '../root/context.js';
	import { TODAY } from '../../internal/timeline/strings.js';
	import type { SchedulerTriggerTodayProps } from '../types.js';

	/** Scheduler.TriggerToday — goes to today, in the time zone of the scheduler. */
	let {
		children,
		class: className = '',
		onclick,
		...restProps
	}: SchedulerTriggerTodayProps = $props();

	const scheduler = useSchedulerContext('Scheduler.TriggerToday');
	const isToday = $derived(
		scheduler.today !== undefined &&
			scheduler.today >= scheduler.firstDay &&
			scheduler.today <= scheduler.lastDay
	);
</script>

<ButtonRoot
	type="button"
	class={className}
	data-current={isToday ? 'true' : undefined}
	{...restProps}
	onclick={(event) => {
		if (!consumerPrevents(onclick, event)) scheduler.goToday();
	}}
>
	{#if children}{@render children()}{:else}{scheduler.text(TODAY)}{/if}
</ButtonRoot>
