<script lang="ts">
	import { Sortable } from '../index.js';

	// Sections one under the other, each with its own list of tasks: a board on the other axis.
	let sections = $state([
		{ id: 'one', tasks: ['a', 'b', 'c'] },
		{ id: 'two', tasks: ['d'] }
	]);

	const listStyle = 'display: flex; flex-direction: column; gap: 8px; padding: 8px;';
</script>

<div style="font: 14px/1 sans-serif;">
	<Sortable.Root>
		<Sortable.List
			id="sections"
			label="Sections"
			bind:items={sections}
			accepts={['section']}
			style={`${listStyle} width: 320px;`}
		>
			{#each sections as section (section.id)}
				<Sortable.Item id={section.id} type="section" data-testid={`section-${section.id}`}>
					<Sortable.Handle data-testid={`title-${section.id}`} style="height: 32px;">
						{section.id}
					</Sortable.Handle>
					<Sortable.List
						id={`${section.id}-tasks`}
						label={section.id}
						bind:items={section.tasks}
						accepts={['task']}
						data-testid={`list-${section.id}`}
						style={`${listStyle} width: 160px; min-height: 56px;`}
					>
						{#each section.tasks as task (task)}
							<Sortable.Item
								id={task}
								type="task"
								data-testid={`task-${task}`}
								style="height: 40px; background: #eee;"
							>
								{task}
							</Sortable.Item>
						{/each}
					</Sortable.List>
				</Sortable.Item>
			{/each}
		</Sortable.List>
	</Sortable.Root>
	<output data-testid="order"
		>{JSON.stringify(
			Object.fromEntries(sections.map((section) => [section.id, section.tasks]))
		)}</output
	>
</div>
