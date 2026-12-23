<script lang="ts">
	import { Sortable } from '../sortable/index.js';

	type Api = { swap?: () => void };
	type Props = {
		/** The swap runs from an attachment, while the page mounts. */
		swapAtMount?: boolean;
		/** The id of the list in both branches. A missing id is a generated one. */
		listId?: string;
		api?: Api;
	};
	let { swapAtMount = false, listId, api = {} }: Props = $props();

	// svelte-ignore state_referenced_locally
	const idProps = listId === undefined ? {} : { id: listId };
	let own = $state(false);
	let items = $state([{ id: 'a' }, { id: 'b' }, { id: 'c' }]);
	api.swap = () => (own = true);
	function swapNow() {
		own = true;
	}
</script>

{#snippet rows()}
	{#each items as entry (entry.id)}
		<Sortable.Item id={entry.id} data-testid="item-{entry.id}">{entry.id}</Sortable.Item>
	{/each}
{/snippet}

<Sortable.Root>
	<p data-testid="order">{items.map((entry) => entry.id).join(',')}</p>
	{#if own}
		<Sortable.List {...idProps} label="Own" bind:items data-testid="own-list">
			{@render rows()}
		</Sortable.List>
	{:else}
		<Sortable.List {...idProps} label="Default" bind:items data-testid="default-list">
			{@render rows()}
		</Sortable.List>
		{#if swapAtMount}
			<span {@attach () => void swapNow()}></span>
		{/if}
	{/if}
</Sortable.Root>
