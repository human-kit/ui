<script lang="ts">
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
		{ accessorKey: 'team', header: 'Team', width: 130 },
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
		<span class="flex h-full items-center gap-2 px-3 font-medium">
			<span aria-hidden="true">{closed.includes(row.title) ? '+' : '−'}</span>
			{row.title}
		</span>
	{/snippet}
</Grid>
