<script lang="ts">
	import { Scheduler, type SchedulerRootProps } from '../index.js';

	// The props come in one spread, as in a wrapper that passes its own props on.
	let props = $state.raw<SchedulerRootProps>({
		date: '2026-03-11',
		view: 'week',
		timeZone: 'UTC',
		events: []
	});
</script>

<button onclick={() => (props = { ...props })}>Change a prop</button>
<Scheduler.Root {...props}>
	<Scheduler.TriggerNext>Next</Scheduler.TriggerNext>
	<Scheduler.TimeGrid style="height:300px" />
</Scheduler.Root>
