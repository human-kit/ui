<script lang="ts">
	import { tick } from 'svelte';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import GripVertical from '@lucide/svelte/icons/grip-vertical';
	import { Menu, Sortable } from '@human-kit/ui';

	let root: HTMLDivElement | null = $state(null);

	let lists = $state([
		{
			id: 'backlog',
			label: 'Backlog',
			items: [
				{ id: 'search', title: 'Add search' },
				{ id: 'export', title: 'Export to CSV' },
				{ id: 'avatars', title: 'Upload avatars' }
			]
		},
		{
			id: 'sprint',
			label: 'This sprint',
			items: [{ id: 'login', title: 'Fix the login' }]
		}
	]);

	const titleOf = (id: string | number) =>
		lists.flatMap((list) => list.items).find((item) => item.id === id)?.title;

	const motion =
		'translate-y-(--sortable-shift) data-[dragging=true]:translate-x-(--sortable-drag-x) ' +
		'data-[dragging=true]:translate-y-(--sortable-drag-y) in-data-[dragging=true]:transition-[translate] ' +
		'in-data-[dragging=true]:duration-150 motion-reduce:transition-none data-[dragging=true]:z-10 ' +
		'data-[dragging=true]:shadow-md data-[placeholder=true]:opacity-0 ' +
		'data-[placeholder=true]:translate-none!';

	const itemClass =
		'flex h-11 items-center gap-1 rounded-md border border-neutral-200 bg-white pr-1 text-sm ' +
		'text-neutral-800 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100';
	const handleClass =
		'flex h-full w-8 cursor-grab items-center justify-center rounded-l-md text-neutral-400 outline-none ' +
		'hover:text-neutral-700 data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 ' +
		'data-[focus-visible=true]:outline-neutral-900 dark:hover:text-neutral-200 ' +
		'dark:data-[focus-visible=true]:outline-white';
	const triggerClass =
		'flex size-8 items-center justify-center rounded text-neutral-500 outline-none hover:bg-neutral-100 ' +
		'hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-neutral-900 ' +
		'dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white dark:focus-visible:outline-white';
	const contentClass =
		'min-w-44 border border-neutral-200 bg-white p-1 shadow-md dark:border-neutral-800 dark:bg-neutral-900';
	const menuItemClass =
		'flex cursor-default items-center px-2 py-1.5 text-sm text-neutral-900 outline-none ' +
		'data-disabled:cursor-not-allowed data-disabled:opacity-40 data-highlighted:bg-neutral-100 ' +
		'dark:text-neutral-100 dark:data-highlighted:bg-neutral-800 ' +
		'forced-colors:data-highlighted:forced-color-adjust-none forced-colors:data-highlighted:bg-[Highlight] ' +
		'forced-colors:data-highlighted:text-[HighlightText]';

	// A move from the menu is a drop with the reason `menu`. The same slide animates it.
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

<Sortable.Root
	bind:element={root}
	onDragEnd={slide}
	class="grid w-full max-w-lg grid-cols-1 gap-4 sm:grid-cols-2"
>
	{#each lists as list (list.id)}
		<section class="flex flex-col gap-2">
			<h3 class="text-sm font-medium text-neutral-900 dark:text-white">{list.label}</h3>
			<Sortable.List
				id={list.id}
				label={list.label}
				bind:items={list.items}
				class="flex min-h-24 flex-col gap-2 rounded-lg border border-dashed border-neutral-200 p-2 data-[dragging=true]:pb-[calc(0.5rem+max(0px,var(--sortable-list-shift,0px)))] dark:border-neutral-800"
			>
				{#each list.items as item (item.id)}
					<Sortable.Item
						id={item.id}
						label={item.title}
						data-flip={item.id}
						class="{itemClass} {motion}"
					>
						<Sortable.Handle class={handleClass}>
							<GripVertical class="size-4" aria-hidden="true" />
						</Sortable.Handle>
						<span class="flex-1 truncate">{item.title}</span>
						<Sortable.MoveTargets>
							{#snippet children({ targets, triggerLabel })}
								<Menu.Root>
									<Menu.Trigger class={triggerClass} aria-label={triggerLabel}>
										<Ellipsis class="size-4" aria-hidden="true" />
									</Menu.Trigger>
									<Menu.Content class={contentClass} placement="bottom-end">
										{#each targets as target (target.key)}
											{#if target.kind === 'list'}
												<Menu.Separator class="my-1 h-px bg-neutral-200 dark:bg-neutral-800" />
											{/if}
											<Menu.Item
												class={menuItemClass}
												disabled={target.disabled}
												onAction={target.move}>{target.label}</Menu.Item
											>
										{/each}
									</Menu.Content>
								</Menu.Root>
							{/snippet}
						</Sortable.MoveTargets>
					</Sortable.Item>
				{/each}
			</Sortable.List>
		</section>
	{/each}
	<Sortable.Overlay
		class="flex cursor-grabbing items-center gap-2 rounded-md border border-neutral-300 bg-white pr-3 text-sm text-neutral-800 shadow-lg dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
	>
		{#snippet children({ itemId })}
			<span
				class="flex h-full w-8 items-center justify-center text-neutral-700 dark:text-neutral-200"
			>
				<GripVertical class="size-4" aria-hidden="true" />
			</span>
			{titleOf(itemId)}
		{/snippet}
	</Sortable.Overlay>
</Sortable.Root>
