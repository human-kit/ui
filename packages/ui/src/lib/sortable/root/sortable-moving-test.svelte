<script lang="ts">
	import { Sortable } from '../index.js';

	// Lists in a frame that centers them: a list that grows during a drag also moves.
	let {
		first = ['a', 'b', 'c', 'd'],
		second,
		row = false,
		horizontal = false,
		overlay = false,
		indicator = false,
		onMove
	}: {
		first?: string[];
		second?: string[];
		/** Puts the two lists side by side, each one centered. Else the pair is centered. */
		row?: boolean;
		/** Right-to-left rows of items, as wide as their content. */
		horizontal?: boolean;
		overlay?: boolean;
		indicator?: boolean;
		onMove?: (move: { to: { listId: unknown; index: number } }) => void;
	} = $props();

	// svelte-ignore state_referenced_locally
	let one = $state.raw(first);
	// svelte-ignore state_referenced_locally
	let two = $state.raw(second ?? []);
	let banner = $state(0);
</script>

<!-- Content above the frame that gets taller, as a banner that loads. -->
<button data-testid="banner-grow" onclick={() => (banner = 30)}>grow</button>
<div style="height: {banner}px"></div>
<div
	data-testid="frame"
	dir={horizontal ? 'rtl' : undefined}
	style="display: flex; align-items: center; justify-content: center; gap: 24px; width: 340px; height: 440px; font: 14px/20px sans-serif"
>
	<Sortable.Root
		{onMove}
		dropAnimation
		style={row ? 'display: contents' : horizontal ? 'width: 300px' : undefined}
	>
		{#each [{ id: 'first' }, ...(second ? [{ id: 'second' }] : [])] as list (list.id)}
			<Sortable.List
				id={list.id}
				label={list.id}
				orientation={horizontal ? 'horizontal' : 'vertical'}
				bind:items={
					() => (list.id === 'first' ? one : two),
					(next) => (list.id === 'first' ? (one = next) : (two = next))
				}
				getItemKey={(word: string) => word}
				data-testid="list-{list.id}"
				style="position: relative; display: flex; gap: 8px; transition: padding 120ms; {horizontal
					? 'width: max-content; margin-bottom: 8px; padding-inline-end: max(0px, var(--sortable-list-shift, 0px))'
					: 'flex-direction: column; width: 150px; padding-bottom: max(0px, var(--sortable-list-shift, 0px))'}"
			>
				{#each list.id === 'first' ? one : two as id (id)}
					<Sortable.Item
						{id}
						data-testid="item-{id}"
						style="box-sizing: border-box; height: 40px; flex: none; {horizontal
							? 'width: 60px; '
							: ''}translate: {overlay
							? '0 var(--sortable-shift, 0px)'
							: horizontal
								? 'var(--sortable-drag-x, var(--sortable-shift, 0px)) var(--sortable-drag-y, 0px)'
								: 'var(--sortable-drag-x, 0px) var(--sortable-drag-y, var(--sortable-shift, 0px))'}"
					>
						{id}
					</Sortable.Item>
				{/each}
				{#if indicator}
					<Sortable.DropIndicator data-testid="indicator" style="height: 2px; background: red" />
				{/if}
			</Sortable.List>
		{/each}
		{#if overlay}
			<Sortable.Overlay />
		{/if}
	</Sortable.Root>
</div>
<output data-testid="order">{[...one, '|', ...two].join(' ')}</output>
