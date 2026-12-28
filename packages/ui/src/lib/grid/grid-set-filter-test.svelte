<script lang="ts">
	import { filtering } from './filter/index.js';
	import { Grid, gridFor } from './index.js';

	let items = $state.raw([
		{ id: 1, place: 'Europe/Spain', team: 'Red' },
		{ id: 2, place: 'Europe/Italy', team: 'Blue' },
		{ id: 3, place: 'America/Peru', team: 'Green' }
	]);
	const grid = gridFor(() => items, { filtering }, [
		{ accessorKey: 'id', header: 'Id' },
		{
			accessorKey: 'place',
			header: 'Place',
			filter: { type: 'set', path: (place) => place.split('/') }
		},
		{ accessorKey: 'team', header: 'Team', filter: { type: 'set' } }
	]);
	(globalThis as unknown as { setFilterTest: object }).setFilterTest = {
		grid,
		add: (team: string) => (items = [...items, { id: items.length + 1, place: 'Asia/Japan', team }])
	};
</script>

<Grid {grid} aria-label="Teams" style="height: 420px" />
