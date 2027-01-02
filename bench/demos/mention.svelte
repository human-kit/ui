<script>
	import { Mention } from '@human-kit/ui/mention';
	import { fruits } from './data.js';

	let { tick = 0 } = $props();
	const items = fruits.map((fruit) => ({ id: fruit.id, label: fruit.label }));
</script>

<Mention.Root triggers={[{ char: '@', items }]}>
	<Mention.Textarea aria-label="Reply {tick}" rows={3} />
	<Mention.Popup>
		<Mention.Empty>No one</Mention.Empty>
		<Mention.List aria-label="People">
			{#snippet children(person)}
				<Mention.Item item={person}>{person.label}</Mention.Item>
			{/snippet}
		</Mention.List>
	</Mention.Popup>
</Mention.Root>
