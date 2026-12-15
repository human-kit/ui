<script lang="ts">
	import { Sortable } from '../index.js';

	// A Sortable in an item of a different Sortable: the first item of the second list holds it.
	let first = $state(['a', 'b']);
	let second = $state(['x', 'y']);
	let inner = $state(['p', 'q']);

	const listStyle = 'display: flex; flex-direction: column; gap: 8px; padding: 8px;';
	const itemStyle = 'background: #eee; min-height: 40px;';
</script>

<div style="font: 14px/1 sans-serif;">
	<Sortable.Root style="display: flex; gap: 24px; align-items: flex-start;">
		<Sortable.List
			id="first"
			label="First"
			bind:items={first}
			data-testid="list-first"
			style={`${listStyle} width: 220px;`}
		>
			{#each first as id (id)}
				<Sortable.Item {id} data-testid={`item-${id}`} style={itemStyle}>{id}</Sortable.Item>
			{/each}
		</Sortable.List>
		<Sortable.List
			id="second"
			label="Second"
			bind:items={second}
			data-testid="list-second"
			style={`${listStyle} width: 220px;`}
		>
			{#each second as id (id)}
				<Sortable.Item {id} data-testid={`item-${id}`} style={itemStyle}>
					<span>{id}</span>
					{#if id === 'x'}
						<Sortable.Root>
							<Sortable.List
								id="inner"
								label="Inner"
								bind:items={inner}
								data-testid="list-inner"
								style={listStyle}
							>
								{#each inner as innerId (innerId)}
									<Sortable.Item id={innerId} data-testid={`item-${innerId}`} style={itemStyle}
										>{innerId}</Sortable.Item
									>
								{/each}
							</Sortable.List>
						</Sortable.Root>
					{/if}
				</Sortable.Item>
			{/each}
		</Sortable.List>
	</Sortable.Root>
</div>
