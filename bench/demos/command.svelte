<script>
	import { Command } from '@human-kit/ui/command';
	import { fruits } from './data.js';

	let { tick = 0 } = $props();
</script>

<Command.Root>
	<Command.Input aria-label="Search commands {tick}" />
	<Command.List>
		{#each fruits as fruit (fruit.id)}
			<Command.Item id={fruit.id} textValue={fruit.label}>{fruit.label} {tick}</Command.Item>
		{/each}
	</Command.List>
	<Command.Empty>No command</Command.Empty>
</Command.Root>
