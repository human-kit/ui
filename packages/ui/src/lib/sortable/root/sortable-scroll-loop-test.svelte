<script lang="ts">
	import { Sortable } from '../index.js';

	type Props = {
		/** The scroller scrolls along the lists (`vertical`) or across them (`horizontal`). */
		orientation?: 'vertical' | 'horizontal';
		/** The list grows by the shift of the root while it takes an item, as a Kanban column does. */
		grows?: boolean;
		/** The number of items of the tall list. */
		count?: number;
		/** A tall list with few mounted items, as a windowed list: its height is a spacer. */
		spacer?: number;
		/** The padding of the shift goes by a transition, as a consumer can write it. */
		animated?: boolean;
	};
	let {
		orientation = 'vertical',
		grows = true,
		count = 12,
		spacer,
		animated = false
	}: Props = $props();

	const horizontal = $derived(orientation === 'horizontal');
	let short = $state([
		{ id: 's1', label: 'Short 1' },
		{ id: 's2', label: 'Short 2' }
	]);
	// svelte-ignore state_referenced_locally
	let tall = $state(Array.from({ length: count }, (_, i) => ({ id: `t${i}`, label: `Tall ${i}` })));
	const pad = $derived(
		grows
			? horizontal
				? 'padding: 8px; padding-right: calc(8px + max(0px, var(--sortable-list-shift, 0px)));'
				: 'padding: 8px; padding-bottom: calc(8px + max(0px, var(--sortable-list-shift, 0px)));'
			: 'padding: 8px;'
	);
	const listStyle = $derived(
		`display: flex; gap: 8px; flex-direction: ${horizontal ? 'row' : 'column'}; ${pad}` +
			(horizontal ? ' width: max-content;' : ' width: 200px;') +
			(animated ? ' transition: padding 200ms;' : '')
	);
	const itemStyle = $derived(
		horizontal
			? 'width: 80px; height: 40px; flex-shrink: 0; background: #eee;'
			: 'height: 40px; background: #eee;'
	);
</script>

<!-- Adds items to the tall list, as an infinite list does at its end. -->
<button
	type="button"
	data-testid="load-more"
	onclick={() => {
		const from = tall.length;
		tall.push(
			...Array.from({ length: 12 }, (_, i) => ({ id: `t${from + i}`, label: `Tall ${from + i}` }))
		);
	}}
>
	More
</button>

<div
	data-testid="scroller"
	style={horizontal
		? 'width: 300px; overflow-x: auto; font: 14px/1 sans-serif;'
		: 'height: 300px; overflow-y: auto; font: 14px/1 sans-serif;'}
>
	<Sortable.Root
		style={`display: flex; gap: 16px; align-items: flex-start; flex-direction: ${horizontal ? 'column' : 'row'}; width: max-content;`}
	>
		<Sortable.List
			id="short"
			label="Short"
			orientation={horizontal ? 'horizontal' : 'vertical'}
			bind:items={short}
			data-testid="list-short"
			style={listStyle}
		>
			{#each short as entry (entry.id)}
				<Sortable.Item id={entry.id} data-testid={`item-${entry.id}`} style={itemStyle}>
					{entry.label}
				</Sortable.Item>
			{/each}
		</Sortable.List>
		<Sortable.List
			id="tall"
			label="Tall"
			orientation={horizontal ? 'horizontal' : 'vertical'}
			bind:items={tall}
			data-testid="list-tall"
			style={`${listStyle}${spacer ? ` min-height: ${spacer}px; align-content: flex-start;` : ''}`}
		>
			{#each tall as entry (entry.id)}
				<Sortable.Item id={entry.id} data-testid={`item-${entry.id}`} style={itemStyle}>
					{entry.label}
				</Sortable.Item>
			{/each}
		</Sortable.List>
	</Sortable.Root>
</div>
