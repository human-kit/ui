<script lang="ts">
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import GripVertical from '@lucide/svelte/icons/grip-vertical';
	import { Menu, Sortable } from '@human-kit/ui';
	import { listRow } from '../../demo-classes.js';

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
		'in-data-[dragging=true]:duration-200 motion-reduce:transition-none data-[dragging=true]:z-10 ' +
		'data-[dragging=true]:shadow-md data-[dragging=true]:ring-2 data-[dragging=true]:ring-neutral-900/20 dark:data-[dragging=true]:ring-white/25 data-[dragging=true]:bg-neutral-100 dark:data-[dragging=true]:bg-neutral-800 ' +
		'data-[placeholder=true]:opacity-0 ' +
		'data-[placeholder=true]:translate-none!';

	const itemClass =
		'flex h-11 items-center gap-1 rounded-md border border-neutral-200 bg-white pr-1 text-sm ' +
		'text-neutral-800 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100';
	const handleClass =
		'flex h-full w-8 cursor-grab items-center justify-center rounded-l-md text-neutral-400 outline-none ' +
		'hover:text-neutral-700 data-pressed:text-neutral-900 data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 ' +
		'data-[focus-visible=true]:outline-neutral-900 dark:hover:text-neutral-200 dark:data-pressed:text-white ' +
		'dark:data-[focus-visible=true]:outline-white';
	const triggerClass =
		'flex size-8 items-center justify-center rounded pointer-coarse:size-10 text-neutral-500 outline-none transition-colors duration-100 hover:bg-neutral-100 ' +
		'hover:text-neutral-900 data-pressed:bg-neutral-200 data-pressed:duration-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-neutral-900 ' +
		'dark:text-neutral-400 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:hover:text-white dark:focus-visible:outline-white';
	const contentClass =
		'min-w-44 border border-neutral-200 bg-white p-1 shadow-md dark:border-neutral-800 dark:bg-neutral-900 transition-opacity duration-100 ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:opacity-0';
	const menuItemClass =
		`flex cursor-default items-center px-2 py-1.5 ${listRow.touch} text-sm text-neutral-900 outline-none ` +
		'data-disabled:cursor-not-allowed data-disabled:opacity-40 data-highlighted:bg-neutral-100 ' +
		'dark:text-neutral-100 dark:data-highlighted:bg-neutral-800 ' +
		'forced-colors:data-highlighted:forced-color-adjust-none forced-colors:data-highlighted:bg-[Highlight] ' +
		'forced-colors:data-highlighted:text-[HighlightText]';
</script>

<Sortable.Root dropAnimation class="grid w-full max-w-lg grid-cols-1 gap-4 sm:grid-cols-2">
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
					<Sortable.Item id={item.id} label={item.title} class="{itemClass} {motion}">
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
