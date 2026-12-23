<script lang="ts">
	import { ButtonRoot } from '../../button/index.js';
	import { consumerPrevents } from '../../utils/compose-event-handlers.js';
	import { useSchedulerContext } from '../root/context.js';
	import { NEXT } from '../root/strings.js';
	import type { SchedulerTriggerNextProps } from '../types.js';

	/** Scheduler.TriggerNext — goes to the next day, week or month of the view. */
	let {
		children,
		class: className = '',
		onclick,
		...restProps
	}: SchedulerTriggerNextProps = $props();

	const scheduler = useSchedulerContext('Scheduler.TriggerNext');
	const label = $derived(scheduler.text(NEXT));
</script>

<ButtonRoot
	type="button"
	class={className}
	aria-label={label}
	{...restProps}
	onclick={(event) => {
		if (!consumerPrevents(onclick, event)) scheduler.go(1);
	}}
>
	{#if children}{@render children()}{:else}{label}{/if}
</ButtonRoot>
