<script>
	import { Sortable } from '@human-kit/ui/sortable';

	let { tick = 0 } = $props();
	let items = $state(
		Array.from({ length: 10 }, (_, i) => ({ id: `task-${i}`, title: `Task ${i}` }))
	);
</script>

<Sortable.Root>
	<Sortable.List aria-label="Tasks {tick}" bind:items>
		{#each items as task (task.id)}
			<Sortable.Item id={task.id} style="height: 24px">{task.title} {tick}</Sortable.Item>
		{/each}
	</Sortable.List>
</Sortable.Root>
