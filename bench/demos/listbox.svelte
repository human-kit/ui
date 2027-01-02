<script>
	import { ListBox } from '@human-kit/ui/listbox';
	import { fruits } from './data.js';

	let { tick = 0 } = $props();
</script>

<ListBox.Root selectionMode="single" aria-label="Fruits {tick}">
	{#each fruits as fruit (fruit.id)}
		<ListBox.Item id={fruit.id}>{fruit.label} {tick}</ListBox.Item>
	{/each}
</ListBox.Root>
