<script lang="ts">
	import type { Snippet } from 'svelte';
	import SortableItem from '../../sortable/item/sortable-item.svelte';
	import type { SortableItemRenderState } from '../../sortable/types.js';
	import type { KanbanCardProps } from '../types.js';

	/**
	 * Kanban.Card — one card of a column: a Sortable item of the card list.
	 *
	 * Without a `Kanban.CardHandle` the whole card starts a drag, and a finger waits for the touch
	 * delay. With a handle only the handle does.
	 */
	let {
		children: content,
		class: className = '',
		element = $bindable<HTMLDivElement | null>(null),
		...restProps
	}: KanbanCardProps = $props();
</script>

<SortableItem {...restProps} bind:element class={className} data-kanban-card="true">
	{#snippet children(state: SortableItemRenderState)}
		{@render (content as Snippet<[SortableItemRenderState]> | undefined)?.(state)}
	{/snippet}
</SortableItem>
