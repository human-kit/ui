<!-- A list that gets all of its props from one object, as a board that maps its columns does. -->
<script lang="ts">
	import { Sortable } from '../index.js';

	let { list }: { list: { id: string; label: string } } = $props();

	let items = $state([{ id: 'a' }, { id: 'b' }, { id: 'c' }]);
</script>

<Sortable.Root>
	<Sortable.List {...list} bind:items>
		{#each items as item (item.id)}
			<Sortable.Item id={item.id} data-testid="item-{item.id}">Item {item.id}</Sortable.Item>
		{/each}
	</Sortable.List>
</Sortable.Root>
<output data-testid="order">{items.map((item) => item.id).join()}</output>
