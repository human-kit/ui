<script lang="ts">
	import SortableHandle from '../../sortable/handle/sortable-handle.svelte';
	import type { SortableHandleProps } from '../../sortable/types.js';

	/**
	 * Kanban.CardHandle — the part of a card that starts a drag, for a card with its own clicks.
	 * It is a Sortable handle: a drag from it starts at once on a touch screen.
	 */
	let {
		children,
		class: className = '',
		element = $bindable<HTMLDivElement | null>(null),
		...restProps
	}: SortableHandleProps = $props();
</script>

<SortableHandle {...restProps} bind:element class={className} data-kanban-card-handle="true">
	{@render children?.()}
</SortableHandle>
