<script lang="ts">
	import { tick } from 'svelte';
	import { Sortable } from '@human-kit/ui';

	let root: HTMLDivElement | null = $state(null);

	let todo = $state([
		{ id: 'logo', title: 'Draw the logo' },
		{ id: 'copy', title: 'Write the copy' },
		{ id: 'form', title: 'Build the form' }
	]);
	let done = $state([{ id: 'domain', title: 'Buy the domain' }]);

	const listClass =
		'relative flex min-h-32 flex-col gap-2 rounded-lg border border-neutral-200 p-2 ' +
		'data-[drop-target=true]:border-blue-500 dark:border-neutral-800 dark:data-[drop-target=true]:border-blue-400';

	const itemClass =
		'flex h-10 cursor-grab items-center rounded-md bg-neutral-100 px-3 text-sm text-neutral-800 outline-none ' +
		'select-none data-[dragging=true]:opacity-40 data-[focus-visible=true]:outline-solid ' +
		'data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-neutral-900 ' +
		'dark:bg-neutral-800 dark:text-neutral-100 dark:data-[focus-visible=true]:outline-white';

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

<Sortable.Root bind:element={root} onDragEnd={slide} class="grid w-full max-w-md grid-cols-2 gap-4">
	<section class="flex flex-col gap-2">
		<h3 id="connected-todo" class="text-sm font-medium text-neutral-900 dark:text-white">To do</h3>
		<Sortable.List id="todo" aria-labelledby="connected-todo" bind:items={todo} class={listClass}>
			{#each todo as task (task.id)}
				<Sortable.Item id={task.id} data-flip={task.id} class={itemClass}
					>{task.title}</Sortable.Item
				>
			{/each}
			<Sortable.DropIndicator class="h-0.5 -translate-y-1/2 rounded-full bg-blue-500" />
		</Sortable.List>
	</section>
	<section class="flex flex-col gap-2">
		<h3 id="connected-done" class="text-sm font-medium text-neutral-900 dark:text-white">Done</h3>
		<Sortable.List id="done" aria-labelledby="connected-done" bind:items={done} class={listClass}>
			{#each done as task (task.id)}
				<Sortable.Item id={task.id} data-flip={task.id} class={itemClass}
					>{task.title}</Sortable.Item
				>
			{/each}
			<Sortable.DropIndicator class="h-0.5 -translate-y-1/2 rounded-full bg-blue-500" />
		</Sortable.List>
	</section>
</Sortable.Root>
