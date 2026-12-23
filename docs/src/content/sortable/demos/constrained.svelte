<script lang="ts">
	import { tick } from 'svelte';
	import { Sortable } from '@human-kit/ui';

	let root: HTMLDivElement | null = $state(null);

	type Entry = { id: string; name: string; type: 'fruit' | 'vegetable'; disabled?: boolean };

	let pantry = $state<Entry[]>([
		{ id: 'apple', name: 'Apple', type: 'fruit' },
		{ id: 'carrot', name: 'Carrot', type: 'vegetable' },
		{ id: 'pear', name: 'Pear', type: 'fruit' },
		{ id: 'leek', name: 'Leek', type: 'vegetable', disabled: true },
		{ id: 'plum', name: 'Plum', type: 'fruit' }
	]);
	let bowl = $state<Entry[]>([]);

	// A list that takes the item grows by `--sortable-list-shift`, thus the room fits in it.
	const listClass =
		'flex min-h-40 flex-col gap-2 rounded-lg border border-neutral-200 p-2 ' +
		'data-[dragging=true]:pb-[calc(0.5rem+max(0px,var(--sortable-list-shift,0px)))] ' +
		'data-[dragging=true]:transition-[padding] motion-reduce:transition-none ' +
		'data-[drop-target=true]:border-blue-500 data-[over=true]:not-[[data-drop-target]]:border-red-500 ' +
		'dark:border-neutral-800';

	const itemClass =
		'flex h-10 cursor-grab items-center justify-between rounded-md bg-neutral-100 px-3 text-sm text-neutral-800 ' +
		'outline-none select-none data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-50 ' +
		'data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 ' +
		'data-[focus-visible=true]:outline-neutral-900 dark:bg-neutral-800 dark:text-neutral-100 ' +
		'dark:data-[focus-visible=true]:outline-white';

	// The other items make room with `--sortable-shift`. In a keyboard drag the item goes to its
	// target with `--sortable-drag-x` and `--sortable-drag-y`. The transition is on only during
	// a drag: at the drop the shifts go away at once, and `slide` animates the change. With the
	// overlay, the item of a pointer drag is a placeholder: it stays at its place, hidden.
	const motion =
		'translate-y-(--sortable-shift) data-[dragging=true]:translate-x-(--sortable-drag-x) ' +
		'data-[dragging=true]:translate-y-(--sortable-drag-y) in-data-[dragging=true]:transition-[translate] ' +
		'in-data-[dragging=true]:duration-150 motion-reduce:transition-none data-[dragging=true]:z-10 ' +
		'data-[dragging=true]:shadow-md data-[placeholder=true]:opacity-0 ' +
		'data-[placeholder=true]:translate-none!';

	// The library moves nothing. During a drag the items move by `--sortable-shift`, with a
	// transition only while the root shows `data-dragging`. At the drop the order changes and
	// the shifts go away in the same frame, thus a shifted item is already at its new place.
	// `onDragEnd` comes before that change: it reads where each item is on the screen, and after
	// `tick()` it slides each item from there. A cancel slides the items back the same way.
	async function slide({
		itemId,
		dropRect
	}: {
		itemId: string | number;
		dropRect: DOMRect | null;
	}) {
		if (!root || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const container = root;
		const items = () => [...container.querySelectorAll<HTMLElement>('[data-flip]')];
		const before: Record<string, DOMRect> = {};
		for (const node of items()) before[node.dataset.flip ?? ''] = node.getBoundingClientRect();
		// The overlay, or the item, where the drag ended.
		if (dropRect) before[String(itemId)] = dropRect;
		await tick();
		for (const node of items()) {
			const from = before[node.dataset.flip ?? ''];
			if (!from) continue;
			const to = node.getBoundingClientRect();
			const dx = from.left - to.left;
			const dy = from.top - to.top;
			if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
			node.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], {
				duration: 200,
				easing: 'cubic-bezier(0.2, 0, 0, 1)'
			});
		}
	}
</script>

<Sortable.Root bind:element={root} onDragEnd={slide} class="grid w-full max-w-md grid-cols-2 gap-4">
	<div class="flex flex-col gap-2">
		<p class="text-sm font-medium text-neutral-900 dark:text-white">Pantry</p>
		<Sortable.List id="pantry" label="Pantry" bind:items={pantry} class={listClass}>
			{#each pantry as entry (entry.id)}
				<Sortable.Item
					id={entry.id}
					type={entry.type}
					disabled={entry.disabled}
					data-flip={entry.id}
					class="{itemClass} {motion}"
				>
					{entry.name}
					<span class="text-xs text-neutral-500 dark:text-neutral-400">{entry.type}</span>
				</Sortable.Item>
			{/each}
		</Sortable.List>
	</div>
	<div class="flex flex-col gap-2">
		<p class="text-sm font-medium text-neutral-900 dark:text-white">
			Fruit bowl <span class="text-neutral-500 dark:text-neutral-400">({bowl.length}/3)</span>
		</p>
		<Sortable.List
			id="bowl"
			label="Fruit bowl"
			bind:items={bowl}
			accepts={['fruit']}
			maxItems={3}
			class={listClass}
		>
			{#each bowl as entry (entry.id)}
				<Sortable.Item
					id={entry.id}
					type={entry.type}
					data-flip={entry.id}
					class="{itemClass} {motion}">{entry.name}</Sortable.Item
				>
			{/each}
		</Sortable.List>
	</div>
	<!-- The overlay turns red over a list that refuses the item: a drop there is a cancel. -->
	<Sortable.Overlay
		class="flex cursor-grabbing items-center justify-between rounded-md border border-red-500 bg-neutral-100 px-3 text-sm text-neutral-800 shadow-lg data-[can-drop=true]:border-transparent dark:bg-neutral-800 dark:text-neutral-100"
	>
		{#snippet children({ itemId })}
			{@const entry = [...pantry, ...bowl].find((candidate) => candidate.id === itemId)}
			{entry?.name}
			<span class="text-xs text-neutral-500 dark:text-neutral-400">{entry?.type}</span>
		{/snippet}
	</Sortable.Overlay>
</Sortable.Root>
