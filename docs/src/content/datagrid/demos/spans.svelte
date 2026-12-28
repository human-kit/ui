<script lang="ts">
	import { Grid } from '@human-kit/ui/grid';
	import { rowSpanning } from '@human-kit/ui/grid/row-span';

	const visits = [
		{ id: 1, country: 'Argentina', city: 'Córdoba', client: 'Aurora', time: '09:00' },
		{ id: 2, country: 'Argentina', city: 'Rosario', client: 'Borealis', time: '11:30' },
		{ id: 3, country: 'Argentina', city: 'Closed on Monday', client: '', time: '' },
		{ id: 4, country: 'Chile', city: 'Santiago', client: 'Delta', time: '10:00' },
		{ id: 5, country: 'Chile', city: 'Valparaíso', client: 'Equinox', time: '15:00' },
		{ id: 6, country: 'Peru', city: 'Lima', client: 'Fathom', time: '09:30' },
		{ id: 7, country: 'Peru', city: 'Closed on Monday', client: '', time: '' }
	];
</script>

<Grid
	items={visits}
	aria-label="Visits of the week"
	class="demo-grid"
	{rowSpanning}
	columns={[
		{ accessorKey: 'country', header: 'Country', rowSpan: true, width: 120 },
		{
			accessorKey: 'city',
			header: 'City',
			width: '1fr',
			minWidth: 120,
			colSpan: (visit) => (visit.client ? 1 : 3)
		},
		{ accessorKey: 'client', header: 'Client', width: 120 },
		{ accessorKey: 'time', header: 'Time', align: 'right', width: 80 }
	]}
/>
