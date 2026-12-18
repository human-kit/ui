<script lang="ts">
	import { tick } from 'svelte';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Lock from '@lucide/svelte/icons/lock';
	import { Kanban, Menu, type KanbanColumnData } from '@human-kit/ui';

	type Card = {
		id: string;
		title: string;
		tag: 'Feature' | 'Bug' | 'Design';
		owner: string;
	};
	type Column = KanbanColumnData<Card> & {
		title: string;
		maxCards?: number;
		locked?: boolean;
	};

	let root: HTMLDivElement | null = $state(null);

	let columns: Column[] = $state([
		{
			id: 'backlog',
			title: 'Backlog',
			cards: [
				{ id: 'search', title: 'Search in the inbox', tag: 'Feature', owner: 'AD' },
				{ id: 'dark', title: 'Dark mode for the charts', tag: 'Design', owner: 'ML' },
				{ id: 'csv', title: 'Export a report to CSV', tag: 'Feature', owner: 'JR' }
			]
		},
		{
			id: 'progress',
			title: 'In progress',
			maxCards: 3,
			cards: [
				{ id: 'login', title: 'Login fails on Safari', tag: 'Bug', owner: 'AD' },
				{ id: 'avatars', title: 'Upload of avatars', tag: 'Feature', owner: 'ML' }
			]
		},
		{
			id: 'review',
			title: 'Review',
			cards: [{ id: 'onboarding', title: 'New onboarding flow', tag: 'Design', owner: 'JR' }]
		},
		{
			id: 'done',
			title: 'Done',
			cards: [{ id: 'billing', title: 'Monthly billing', tag: 'Feature', owner: 'AD' }]
		},
		{
			id: 'archive',
			title: 'Archive',
			locked: true,
			cards: [{ id: 'v1', title: 'Version 1 launch', tag: 'Feature', owner: 'ML' }]
		}
	]);

	const cardOf = (id: string | number) =>
		columns.flatMap((column) => column.cards).find((card) => card.id === id);
	const columnOf = (id: string | number) => columns.find((column) => column.id === id);

	const tagClass: Record<Card['tag'], string> = {
		Feature: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200',
		Bug: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200',
		Design: 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200'
	};

	// The columns move along the board by `--sortable-shift`, and the cards along their column.
	// The transitions are on only during a drag, and off for a reduced motion.
	const columnClass =
		'flex w-72 shrink-0 flex-col rounded-xl bg-neutral-100 translate-x-(--sortable-shift) ' +
		'in-data-[dragging=true]:transition-[translate] in-data-[dragging=true]:duration-200 ' +
		'motion-reduce:transition-none data-[dragging=true]:translate-x-(--sortable-drag-x) ' +
		'data-[dragging=true]:z-10 data-[placeholder=true]:opacity-40 data-[placeholder=true]:translate-none! ' +
		'dark:bg-neutral-900';
	const headerClass =
		'flex cursor-grab items-center justify-between gap-2 rounded-t-xl px-3 pt-3 pb-1 outline-none ' +
		'data-[disabled=true]:cursor-default data-[focus-visible=true]:outline-2 ' +
		'data-[focus-visible=true]:-outline-offset-2 data-[focus-visible=true]:outline-neutral-900 ' +
		'dark:data-[focus-visible=true]:outline-white';
	const listClass =
		'flex min-h-28 flex-1 flex-col gap-2 rounded-b-xl p-2 transition-colors ' +
		'data-[dragging=true]:pb-[calc(0.5rem+max(0px,var(--sortable-list-shift,0px)))] ' +
		'in-data-[dragging=true]:transition-[padding,background-color] motion-reduce:transition-none ' +
		'data-[drop-target=true]:bg-sky-500/10 dark:data-[drop-target=true]:bg-sky-400/10';
	const cardClass =
		'group flex cursor-grab flex-col gap-2 rounded-lg border border-neutral-200 bg-white p-3 text-sm ' +
		'text-neutral-900 shadow-xs outline-none select-none translate-y-(--sortable-shift) ' +
		'data-[dragging=true]:translate-x-(--sortable-drag-x) data-[dragging=true]:translate-y-(--sortable-drag-y) ' +
		'in-data-[dragging=true]:transition-[translate] in-data-[dragging=true]:duration-200 ' +
		'motion-reduce:transition-none data-[dragging=true]:z-10 data-[dragging=true]:shadow-lg ' +
		'data-[placeholder=true]:opacity-0 data-[placeholder=true]:translate-none! ' +
		'data-[disabled=true]:cursor-default data-[disabled=true]:opacity-70 ' +
		'data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 ' +
		'data-[focus-visible=true]:outline-neutral-900 dark:border-neutral-800 dark:bg-neutral-800 ' +
		'dark:text-neutral-100 dark:data-[focus-visible=true]:outline-white';
	const triggerClass =
		'-m-1 flex size-7 shrink-0 items-center justify-center rounded-md text-neutral-500 outline-none ' +
		'hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-neutral-900 ' +
		'dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white dark:focus-visible:outline-white';
	const contentClass =
		'min-w-44 rounded-lg border border-neutral-200 bg-white p-1 shadow-lg dark:border-neutral-800 dark:bg-neutral-900';
	const menuItemClass =
		'flex cursor-default items-center rounded-md px-2 py-1.5 text-sm text-neutral-700 outline-none ' +
		'data-disabled:cursor-not-allowed data-disabled:opacity-40 data-highlighted:bg-neutral-100 ' +
		'data-highlighted:text-neutral-900 dark:text-neutral-200 dark:data-highlighted:bg-neutral-800 ' +
		'dark:data-highlighted:text-white';

	// The library moves nothing at the drop. `onDragEnd` comes before the change: read where each
	// card and column is on the screen, and after `tick()` slide each one from there.
	async function slide({
		kind,
		id,
		dropRect
	}: {
		kind: 'card' | 'column';
		id: string | number;
		dropRect: DOMRect | null;
	}) {
		if (!root || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const container = root;
		const nodes = () => [...container.querySelectorAll<HTMLElement>('[data-flip]')];
		const before: Record<string, DOMRect> = {};
		for (const node of nodes()) before[node.dataset.flip ?? ''] = node.getBoundingClientRect();
		// The overlay, or the item, where the drag ended.
		if (dropRect) before[`${kind}:${id}`] = dropRect;
		await tick();
		for (const node of nodes()) {
			const from = before[node.dataset.flip ?? ''];
			if (!from) continue;
			const to = node.getBoundingClientRect();
			const dx = from.left - to.left;
			const dy = from.top - to.top;
			if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
			node.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], {
				duration: 220,
				easing: 'cubic-bezier(0.2, 0, 0, 1)'
			});
		}
	}
</script>

{#snippet cardBody(card: Card)}
	<span class="leading-snug font-medium">{card.title}</span>
	<span class="flex items-center justify-between">
		<span class="rounded px-1.5 py-0.5 text-xs font-medium {tagClass[card.tag]}">{card.tag}</span>
		<span
			class="flex size-6 items-center justify-center rounded-full bg-neutral-900 text-[10px] font-semibold text-white dark:bg-white dark:text-neutral-900"
			aria-hidden="true">{card.owner}</span
		>
	</span>
{/snippet}

<Kanban.Root bind:columns bind:element={root} onDragEnd={slide} class="w-full">
	<Kanban.Board
		label="Product board"
		class="flex w-full items-start gap-3 overflow-x-auto overscroll-x-contain pb-3"
	>
		{#each columns as column (column.id)}
			<Kanban.Column
				id={column.id}
				label={column.title}
				maxCards={column.maxCards}
				locked={column.locked}
				data-flip="column:{column.id}"
				class={columnClass}
			>
				{#snippet children({ count, full, locked })}
					<Kanban.ColumnHeader class={headerClass}>
						<span
							class="flex items-center gap-1.5 text-sm font-semibold text-neutral-900 dark:text-white"
						>
							{#if locked}<Lock class="size-3.5 text-neutral-500" aria-hidden="true" />{/if}
							{column.title}
						</span>
						<span
							class="rounded-full px-2 py-0.5 text-xs font-medium tabular-nums {full
								? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200'
								: 'bg-neutral-200 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300'}"
						>
							{count}{column.maxCards ? ` / ${column.maxCards}` : ''}
						</span>
					</Kanban.ColumnHeader>
					<Kanban.CardList class={listClass}>
						{#each column.cards as card (card.id)}
							<Kanban.Card
								id={card.id}
								label={card.title}
								data-flip="card:{card.id}"
								class={cardClass}
							>
								<span class="flex items-start justify-between gap-2">
									<span class="leading-snug font-medium">{card.title}</span>
									<Kanban.MoveTargets>
										{#snippet children({ targets, triggerLabel })}
											{@const steps = targets.filter((target) => target.kind !== 'list')}
											{@const others = targets.filter((target) => target.kind === 'list')}
											<Menu.Root>
												<Menu.Trigger class={triggerClass} aria-label={triggerLabel}>
													<Ellipsis class="size-4" aria-hidden="true" />
												</Menu.Trigger>
												<Menu.Content class={contentClass} placement="bottom-end">
													{#each steps as target (target.key)}
														<Menu.Item
															class={menuItemClass}
															disabled={target.disabled}
															onAction={target.move}>{target.label}</Menu.Item
														>
													{/each}
													{#if others.length > 0}
														<Menu.Separator class="my-1 h-px bg-neutral-200 dark:bg-neutral-800" />
													{/if}
													{#each others as target (target.key)}
														<Menu.Item
															class={menuItemClass}
															disabled={target.disabled}
															onAction={target.move}>{target.label}</Menu.Item
														>
													{/each}
												</Menu.Content>
											</Menu.Root>
										{/snippet}
									</Kanban.MoveTargets>
								</span>
								<span class="flex items-center justify-between">
									<span class="rounded px-1.5 py-0.5 text-xs font-medium {tagClass[card.tag]}"
										>{card.tag}</span
									>
									<span
										class="flex size-6 items-center justify-center rounded-full bg-neutral-900 text-[10px] font-semibold text-white dark:bg-white dark:text-neutral-900"
										aria-hidden="true">{card.owner}</span
									>
								</span>
							</Kanban.Card>
						{/each}
					</Kanban.CardList>
				{/snippet}
			</Kanban.Column>
		{/each}
	</Kanban.Board>
	<Kanban.Overlay class="cursor-grabbing">
		{#snippet children({ kind, id })}
			{#if kind === 'card'}
				{@const card = cardOf(id)}
				{#if card}
					<div
						class="flex h-full rotate-2 flex-col gap-2 rounded-lg border border-neutral-200 bg-white p-3 text-sm text-neutral-900 shadow-xl motion-reduce:rotate-0 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
					>
						{@render cardBody(card)}
					</div>
				{/if}
			{:else}
				{@const column = columnOf(id)}
				<div
					class="flex h-full rotate-1 flex-col gap-2 overflow-hidden rounded-xl bg-neutral-100 p-3 shadow-2xl motion-reduce:rotate-0 dark:bg-neutral-900"
				>
					<span class="text-sm font-semibold text-neutral-900 dark:text-white">{column?.title}</span
					>
					{#each column?.cards ?? [] as card (card.id)}
						<div
							class="flex flex-col gap-2 rounded-lg border border-neutral-200 bg-white p-3 text-sm text-neutral-900 dark:border-neutral-800 dark:bg-neutral-800 dark:text-neutral-100"
						>
							{@render cardBody(card)}
						</div>
					{/each}
				</div>
			{/if}
		{/snippet}
	</Kanban.Overlay>
</Kanban.Root>
