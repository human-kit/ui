<script>
	import { Autocomplete } from '@human-kit/ui/autocomplete';
	import { fruits } from './data.js';

	let { tick = 0 } = $props();
</script>

<Autocomplete.Root aria-label="Fruits">
	<Autocomplete.Input aria-label="Search fruits" />
	<Autocomplete.List aria-label="Fruits">
		{#each fruits as fruit (fruit.id)}
			<Autocomplete.Item id={fruit.id} textValue={fruit.label}>
				{fruit.label}
				{tick}
			</Autocomplete.Item>
		{/each}
		<Autocomplete.Empty>No fruits found</Autocomplete.Empty>
	</Autocomplete.List>
</Autocomplete.Root>
