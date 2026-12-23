<script lang="ts">
	import { ButtonRoot } from '../../button/index.js';
	import { consumerPrevents } from '../../utils/compose-event-handlers.js';
	import { useSchedulerContext } from '../root/context.js';
	import { PREVIOUS } from '../root/strings.js';
	import type { SchedulerTriggerPreviousProps } from '../types.js';

	/** Scheduler.TriggerPrevious — goes to the previous day, week or month of the view. */
	let {
		children,
		class: className = '',
		onclick,
		...restProps
	}: SchedulerTriggerPreviousProps = $props();

	const scheduler = useSchedulerContext('Scheduler.TriggerPrevious');
	const label = $derived(scheduler.text(PREVIOUS));
</script>

<ButtonRoot
	type="button"
	class={className}
	aria-label={label}
	{...restProps}
	onclick={(event) => {
		if (!consumerPrevents(onclick, event)) scheduler.go(-1);
	}}
>
	{#if children}{@render children()}{:else}{label}{/if}
</ButtonRoot>
