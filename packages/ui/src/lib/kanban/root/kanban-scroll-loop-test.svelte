<script lang="ts">
	import { Kanban } from '../index.js';

	type Card = { id: string; title: string };
	let { animated = false }: { animated?: boolean } = $props();
	let columns = $state([
		{ id: 'short', cards: [1, 2].map((n): Card => ({ id: `s${n}`, title: `Short ${n}` })) },
		{
			id: 'tall',
			cards: Array.from({ length: 12 }, (_, n): Card => ({ id: `t${n}`, title: `Tall ${n}` }))
		}
	]);
</script>

<div data-testid="scroller" style="height: 300px; overflow: auto; font: 14px/1 sans-serif;">
	<Kanban.Root bind:columns>
		<Kanban.Board
			label="Board"
			style="display: flex; gap: 16px; padding: 8px; align-items: flex-start; width: max-content;"
		>
			{#each columns as column (column.id)}
				<Kanban.Column
					id={column.id}
					label={column.id}
					data-testid={`column-${column.id}`}
					style="width: 180px; flex-shrink: 0; background: #f4f4f4;"
				>
					<Kanban.CardList
						data-testid={`list-${column.id}`}
						style={`display: flex; flex-direction: column; gap: 8px; padding: 8px; padding-bottom: calc(8px + max(0px, var(--sortable-list-shift, 0px)));${animated ? ' transition: padding 200ms;' : ''}`}
					>
						{#each column.cards as card (card.id)}
							<Kanban.Card
								id={card.id}
								label={card.title}
								data-testid={`card-${card.id}`}
								style="height: 40px; background: #fff;"
							>
								{card.title}
							</Kanban.Card>
						{/each}
					</Kanban.CardList>
				</Kanban.Column>
			{/each}
		</Kanban.Board>
	</Kanban.Root>
</div>
