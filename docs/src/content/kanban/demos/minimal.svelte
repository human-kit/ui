<script lang="ts">
	import { Kanban } from '@human-kit/ui';

	// The cards move along their column by `--sortable-shift`. With the keyboard the card goes to
	// its target by `--sortable-drag-x` and `-y`. With a pointer the overlay shows a copy.

	let columns = $state([
		{ id: 'todo', title: 'To do', cards: [{ id: 'a', title: 'Write the brief' }] },
		{ id: 'doing', title: 'Doing', cards: [{ id: 'b', title: 'Draw the logo' }] },
		{ id: 'done', title: 'Done', cards: [{ id: 'c', title: 'Buy the domain' }] }
	]);
</script>

<Kanban.Root bind:columns class="w-full">
	<Kanban.Board label="Tasks" class="flex gap-3 overflow-x-auto pb-2">
		{#each columns as column (column.id)}
			<Kanban.Column
				id={column.id}
				label={column.title}
				class="flex w-48 shrink-0 flex-col rounded-lg border border-neutral-200 bg-white data-shifted:translate-x-(--sortable-shift) data-[dragging=true]:translate-x-(--sortable-drag-x) data-[placeholder=true]:translate-none! data-[placeholder=true]:opacity-0 dark:border-neutral-800 dark:bg-neutral-950"
			>
				<Kanban.ColumnHeader
					class="cursor-grab px-3 py-2 text-sm font-medium data-pressed:opacity-60 text-neutral-900 dark:text-white"
				>
					{column.title}
				</Kanban.ColumnHeader>
				<Kanban.CardList
					class="flex min-h-20 flex-col gap-2 p-2 data-[dragging=true]:pb-[calc(0.5rem+max(0px,var(--sortable-list-shift,0px)))] data-[dragging=true]:transition-[padding] motion-reduce:transition-none"
				>
					{#each column.cards as card (card.id)}
						<Kanban.Card
							id={card.id}
							label={card.title}
							class="cursor-grab rounded-md bg-neutral-100 px-3 py-2 text-sm text-neutral-800 data-pressed:bg-neutral-200 dark:data-pressed:bg-neutral-700 data-shifted:translate-y-(--sortable-shift) data-[dragging=true]:translate-x-(--sortable-drag-x) data-[dragging=true]:translate-y-(--sortable-drag-y) data-[dragging=true]:shadow-md data-[dragging=true]:ring-2 data-[dragging=true]:ring-neutral-900/20 dark:data-[dragging=true]:ring-white/25 data-[placeholder=true]:translate-none! data-[placeholder=true]:opacity-0 dark:bg-neutral-800 dark:text-neutral-100"
						>
							{card.title}
						</Kanban.Card>
					{/each}
				</Kanban.CardList>
			</Kanban.Column>
		{/each}
	</Kanban.Board>
	<!-- The board scrolls, and it cuts a card that moves out of it. The overlay is not cut. -->
	<Kanban.Overlay>
		{#snippet children({ kind, id, columnId })}
			{@const column = columns.find((entry) => entry.id === columnId)}
			{#if kind === 'column'}
				<div
					class="h-full rounded-lg border border-neutral-200 bg-white shadow-lg dark:border-neutral-800 dark:bg-neutral-950"
				>
					<div class="px-3 py-2 text-sm font-medium text-neutral-900 dark:text-white">
						{column?.title}
					</div>
					<div class="flex flex-col gap-2 p-2">
						{#each column?.cards ?? [] as card (card.id)}
							<div
								class="rounded-md bg-neutral-100 px-3 py-2 text-sm text-neutral-800 dark:bg-neutral-800 dark:text-neutral-100"
							>
								{card.title}
							</div>
						{/each}
					</div>
				</div>
			{:else}
				<div
					class="h-full cursor-grabbing rounded-md bg-neutral-100 px-3 py-2 text-sm text-neutral-800 shadow-md ring-2 ring-neutral-900/20 dark:bg-neutral-800 dark:text-neutral-100 dark:ring-white/25"
				>
					{column?.cards.find((card) => card.id === id)?.title}
				</div>
			{/if}
		{/snippet}
	</Kanban.Overlay>
</Kanban.Root>
