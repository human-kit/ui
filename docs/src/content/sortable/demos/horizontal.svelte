<script lang="ts">
	import { tick } from 'svelte';
	import { Sortable } from '@human-kit/ui';

	let root: HTMLDivElement | null = $state(null);

	let tabs = $state(['Inbox', 'Drafts', 'Sent', 'Archive', 'Spam']);

	const itemClass =
		'flex h-9 shrink-0 cursor-grab items-center rounded-full border border-neutral-200 bg-white px-4 text-sm ' +
		'text-neutral-800 outline-none select-none ' +
		'data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 ' +
		'data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 ' +
		'dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-100 dark:data-[focus-visible=true]:outline-white';

	// The other items make room with `--sortable-shift`. In a keyboard drag the item goes to its
	// target with `--sortable-drag-x` and `--sortable-drag-y`. The transition is on only during
	// a drag: at the drop the shifts go away at once, and `slide` animates the change. With the
	// overlay, the item of a pointer drag is a placeholder: it stays at its place, hidden.
	const motion =
		'translate-x-(--sortable-shift) data-[dragging=true]:translate-x-(--sortable-drag-x) ' +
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

<Sortable.Root bind:element={root} onDragEnd={slide} class="w-full max-w-lg overflow-x-auto py-2">
	<Sortable.List
		id="folders"
		label="Folders"
		orientation="horizontal"
		bind:items={tabs}
		getItemKey={(tab) => tab}
		class="flex w-max gap-2 px-1"
	>
		{#each tabs as tab (tab)}
			<Sortable.Item id={tab} data-flip={tab} class="{itemClass} {motion}">{tab}</Sortable.Item>
		{/each}
	</Sortable.List>
	<Sortable.Overlay
		class="flex cursor-grabbing items-center rounded-full border border-neutral-300 bg-white px-4 text-sm text-neutral-800 shadow-lg dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-100"
	>
		{#snippet children({ itemId })}
			{itemId}
		{/snippet}
	</Sortable.Overlay>
</Sortable.Root>
