<script lang="ts">
	import { tick } from 'svelte';
	import { Sortable } from '@human-kit/ui';

	let root: HTMLDivElement | null = $state(null);

	let steps = $state([
		{ id: 'plan', title: 'Plan the release' },
		{ id: 'write', title: 'Write the notes' },
		{ id: 'test', title: 'Test on a phone' },
		{ id: 'ship', title: 'Publish the version' }
	]);

	const itemClass =
		'flex h-11 cursor-grab items-center rounded-md border border-neutral-200 bg-white px-3 text-sm ' +
		'text-neutral-800 outline-none select-none data-[dragging=true]:opacity-40 ' +
		'data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 ' +
		'data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 ' +
		'dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100 ' +
		'dark:data-[focus-visible=true]:outline-white';

	// The library moves nothing. This demo slides the items to their new place: `onDragEnd`
	// comes before the page changes, thus it reads the old positions, and after `tick()` the
	// new ones. A cancel slides the item back from the place where the pointer let it go.
	async function slide({ itemId }: { itemId: string | number }) {
		if (!root || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const container = root;
		const items = () => [...container.querySelectorAll<HTMLElement>('[data-flip]')];
		const before: Record<string, DOMRect> = {};
		for (const node of items()) before[node.dataset.flip ?? ''] = node.getBoundingClientRect();
		const overlay = container.ownerDocument.querySelector('[data-sortable-overlay]');
		if (overlay) before[String(itemId)] = overlay.getBoundingClientRect();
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

<Sortable.Root bind:element={root} onDragEnd={slide} haptics class="w-full max-w-xs">
	<Sortable.List
		id="steps"
		label="Release steps"
		bind:items={steps}
		class="relative flex flex-col gap-2"
	>
		{#each steps as step (step.id)}
			<Sortable.Item id={step.id} data-flip={step.id} class={itemClass}>{step.title}</Sortable.Item>
		{/each}
		<Sortable.DropIndicator class="h-0.5 -translate-y-1/2 rounded-full bg-blue-500" />
	</Sortable.List>
	<Sortable.Overlay
		class="flex cursor-grabbing items-center rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-800 shadow-lg dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
	>
		{#snippet children({ itemId })}
			{steps.find((step) => step.id === itemId)?.title}
		{/snippet}
	</Sortable.Overlay>
</Sortable.Root>
