<script lang="ts">
	import { Grid } from '@human-kit/ui/grid';
	import { filtering } from '@human-kit/ui/grid/filter';

	const places = ['Argentina/Córdoba', 'Argentina/Rosario', 'Chile/Santiago', 'Peru/Lima'];
	const orders = Array.from({ length: 500 }, (_, i) => ({
		id: i + 1,
		client: `Client ${1 + ((i * 7) % 90)}`,
		place: places[(i * 5) % 4],
		units: 1 + ((i * 13) % 40),
		due: new Date(2026, i % 12, 1 + ((i * 11) % 28)),
		paid: i % 3 === 0
	}));
	const day = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' });
</script>

<Grid
	items={orders}
	aria-label="Orders"
	class="demo-grid"
	style="height: 380px"
	{filtering}
	filterDisplay="both"
	columns={[
		{ accessorKey: 'client', header: 'Client', filter: 'text', width: 130 },
		{
			accessorKey: 'place',
			header: 'Place',
			width: 170,
			filter: { type: 'set', path: (place) => place.split('/') }
		},
		{ accessorKey: 'units', header: 'Units', filter: 'number', align: 'right', width: 120 },
		{
			accessorKey: 'due',
			header: 'Due',
			filter: 'date',
			width: 150,
			format: (due) => day.format(due)
		},
		{ accessorKey: 'paid', header: 'Paid', filter: 'boolean', width: 110 }
	]}
/>
