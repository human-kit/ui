<script lang="ts">
	import { Sortable } from '../index.js';

	// Lists that wrap, with pixel sizes: each word is `[id, width]`.
	type Word = [string, number];

	let {
		words = [],
		other,
		dir = 'ltr',
		width = 320,
		justify = 'flex-start',
		height,
		transition = true,
		onMove
	}: {
		words?: Word[];
		/** A second list under the first one. */
		other?: Word[];
		dir?: 'ltr' | 'rtl';
		width?: number;
		justify?: string;
		/** Centers the lists in this height, thus a list that grows also moves. */
		height?: number;
		transition?: boolean;
		onMove?: (move: { to: { listId: unknown; index: number } }) => void;
	} = $props();

	// svelte-ignore state_referenced_locally
	let first = $state.raw(words);
	// svelte-ignore state_referenced_locally
	let second = $state.raw(other ?? []);
</script>

<div
	{dir}
	data-testid="frame"
	style="position: relative; width: {width}px; font: 14px/20px sans-serif; {height
		? `display: flex; flex-direction: column; justify-content: center; height: ${height}px`
		: ''}"
>
	<Sortable.Root {onMove}>
		{#each [{ id: 'first' }, ...(other ? [{ id: 'second' }] : [])] as list (list.id)}
			<Sortable.List
				id={list.id}
				label={list.id}
				orientation="horizontal"
				bind:items={
					() => (list.id === 'first' ? first : second),
					(next) => (list.id === 'first' ? (first = next) : (second = next))
				}
				getItemKey={(word: Word) => word[0]}
				data-testid="list-{list.id}"
				style="display: flex; flex-wrap: wrap; justify-content: {justify}; box-sizing: border-box; gap: 6px 4px; padding: 8px; padding-bottom: calc(8px + max(0px, var(--sortable-list-shift-y, 0px))); margin-bottom: 40px; min-height: 48px; {height &&
				transition
					? 'transition: padding 120ms'
					: ''}"
			>
				{#each list.id === 'first' ? first : second as [id, size] (id)}
					<Sortable.Item
						{id}
						data-testid="item-{id}"
						style="box-sizing: border-box; width: {size}px; height: 32px; translate: var(--sortable-shift-x) var(--sortable-shift-y)"
					>
						{id}
					</Sortable.Item>
				{/each}
			</Sortable.List>
		{/each}
	</Sortable.Root>
	<output data-testid="order">{[...first, '|', ...second].map((w) => w[0]).join(' ')}</output>
</div>
