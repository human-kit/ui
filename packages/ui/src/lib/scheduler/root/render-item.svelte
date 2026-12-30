<script lang="ts">
	import SchedulerEvent from '../event/scheduler-event.svelte';
	import type { SchedulerItem } from '../types.js';
	import { useSchedulerContext } from './context.js';

	/** One event: your `event` snippet, or the plain one. */
	let { item }: { item: SchedulerItem } = $props();

	const scheduler = useSchedulerContext('Scheduler.Event');
	const snippet = $derived(scheduler.props.event);
</script>

{#if snippet}
	{@render snippet(item)}
{:else}
	<SchedulerEvent {item} />
{/if}
