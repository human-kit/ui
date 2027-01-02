<script lang="ts">
	import { Gantt, type GanttRootProps } from '../index.js';

	// The props come in one spread, as in a wrapper that passes its own props on.
	let props = $state.raw<GanttRootProps>({
		scale: 'day',
		timeZone: 'UTC',
		tasks: [{ id: 1, title: 'One', start: '2026-03-09', end: '2026-03-12' }]
	});
</script>

<button onclick={() => (props = { ...props })}>Change a prop</button>
<Gantt.Root {...props}>
	<Gantt.TriggerZoomOut>Zoom out</Gantt.TriggerZoomOut>
	<Gantt.Chart style="height:200px" />
</Gantt.Root>
