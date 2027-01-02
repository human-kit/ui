<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { defineColumns, Grid } from '@human-kit/ui/grid';

	const teams = ['Design', 'Engineering', 'Support'];
	const names = ['Ada', 'Grace', 'Alan', 'Edsger', 'Barbara', 'Donald', 'Radia', 'Ken'];
	const people = teams.flatMap((team, t) =>
		names.map((name, i) => ({
			id: `${team}-${i}`,
			name,
			team,
			tasks: 1 + ((i * 7 + t * 3) % 12)
		}))
	);

	let closed = $state.raw<readonly string[]>([]);
	const lines = $derived(
		teams.flatMap((team) => [
			{ id: team, title: team },
			...(closed.includes(team) ? [] : people.filter((person) => person.team === team))
		])
	);
	const toggle = (team: string) =>
		(closed = closed.includes(team) ? closed.filter((name) => name !== team) : [...closed, team]);

	const columns = defineColumns(people, [
		{ accessorKey: 'name', header: 'Name', rowHeader: true, width: '1fr', minWidth: 120 },
		{ accessorKey: 'team', header: 'Team', width: 116 },
		{ accessorKey: 'tasks', header: 'Tasks', align: 'right', width: 90 }
	]);
</script>

<Grid
	items={lines}
	{columns}
	aria-label="People by team"
	class="demo-grid"
	style="height: 320px"
	isSection={(line) => 'title' in line}
	sectionText={(line) => line.title}
	sectionAttributes={(line) => ({ 'aria-expanded': !closed.includes(line.title) })}
	onSectionAction={(_, line) => toggle(line.title)}
>
	{#snippet section({ row })}
		<span class="flex h-full items-center gap-1 font-medium text-neutral-900 dark:text-white">
			<ChevronRight
				class="size-4 text-neutral-500 {closed.includes(row.title) ? '' : 'rotate-90'}"
				aria-hidden="true"
			/>
			{row.title}
		</span>
	{/snippet}
</Grid>
