<script>
	import { Kanban } from '@human-kit/ui/kanban';

	let { tick = 0 } = $props();
	let columns = $state(
		['To do', 'Doing', 'Done'].map((title, c) => ({
			id: `column-${c}`,
			title,
			cards: [0, 1, 2].map((i) => ({ id: `card-${c}-${i}`, title: `Task ${c}${i}` }))
		}))
	);
</script>

<Kanban.Root bind:columns>
	<Kanban.Board label="Tasks {tick}">
		{#each columns as column (column.id)}
			<Kanban.Column id={column.id} label={column.title}>
				<Kanban.ColumnHeader>{column.title} {tick}</Kanban.ColumnHeader>
				<Kanban.CardList>
					{#each column.cards as card (card.id)}
						<Kanban.Card id={card.id} label={card.title}>{card.title}</Kanban.Card>
					{/each}
				</Kanban.CardList>
			</Kanban.Column>
		{/each}
	</Kanban.Board>
	<Kanban.Overlay />
</Kanban.Root>
