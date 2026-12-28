<script lang="ts">
	import { cellNotesFor, Grid } from '@human-kit/ui/grid';
	import { menus } from '@human-kit/ui/grid/menu';
	import { cellNotes } from '@human-kit/ui/grid/notes';
	import { cellTooltips } from '@human-kit/ui/grid/tooltip';

	const people = [
		{
			id: 1,
			name: 'Ada Lovelace',
			about: 'Wrote the first program for a machine that nobody built'
		},
		{
			id: 2,
			name: 'Grace Hopper',
			about: 'Made the first compiler, and found the first bug in a relay'
		},
		{ id: 3, name: 'Alan Turing', about: 'Told what a computer can and cannot calculate' },
		{
			id: 4,
			name: 'Barbara Liskov',
			about: 'Made data abstraction a part of programming languages'
		}
	];
	let notes = $state.raw(cellNotesFor(people));
	notes = [{ row: 2, column: 'name', text: 'Ask her about the clocks.' }];
</script>

<Grid
	items={people}
	aria-label="People"
	class="demo-grid"
	{menus}
	tooltips={cellTooltips}
	notes={cellNotes}
	bind:cellNotes={notes}
	columns={[
		{ accessorKey: 'name', header: 'Name', rowHeader: true, width: 140 },
		{ accessorKey: 'about', header: 'About', width: '1fr', minWidth: 140 }
	]}
/>
