<script lang="ts">
	import { Kanban } from '@human-kit/ui';

	// The cards move along their column by `--sortable-shift`, and the dragged card follows the
	// pointer, or goes to its target with the keyboard, by `--sortable-drag-x` and `-y`.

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
				class="flex w-48 shrink-0 flex-col rounded-lg border border-neutral-200 bg-white data-shifted:translate-x-(--sortable-shift) data-[dragging=true]:translate-x-(--sortable-drag-x) dark:border-neutral-800 dark:bg-neutral-950"
			>
				<Kanban.ColumnHeader
					class="cursor-grab px-3 py-2 text-sm font-medium data-pressed:opacity-60 text-neutral-900 dark:text-white"
				>
					{column.title}
				</Kanban.ColumnHeader>
				<Kanban.CardList class="flex min-h-20 flex-col gap-2 p-2">
					{#each column.cards as card (card.id)}
						<Kanban.Card
							id={card.id}
							label={card.title}
							class="cursor-grab rounded-md bg-neutral-100 px-3 py-2 text-sm text-neutral-800 data-pressed:bg-neutral-200 dark:data-pressed:bg-neutral-700 data-shifted:translate-y-(--sortable-shift) data-[dragging=true]:translate-x-(--sortable-drag-x) data-[dragging=true]:translate-y-(--sortable-drag-y) data-[dragging=true]:shadow-md data-[dragging=true]:ring-2 data-[dragging=true]:ring-neutral-900/20 dark:data-[dragging=true]:ring-white/25 dark:bg-neutral-800 dark:text-neutral-100"
						>
							{card.title}
						</Kanban.Card>
					{/each}
				</Kanban.CardList>
			</Kanban.Column>
		{/each}
	</Kanban.Board>
</Kanban.Root>
