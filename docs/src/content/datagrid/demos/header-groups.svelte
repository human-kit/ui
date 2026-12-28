<script lang="ts">
	import { Grid } from '@human-kit/ui/grid';
	import { headerGroups } from '@human-kit/ui/grid/header-groups';

	const cities = ['Buenos Aires', 'São Paulo', 'Santiago', 'Lima', 'Montevideo', 'Bogotá'];
	const stores = cities.map((city, i) => ({
		id: i + 1,
		city,
		jan: 40 + ((i * 17) % 50),
		feb: 35 + ((i * 29) % 50),
		mar: 50 + ((i * 11) % 50),
		first: 125 + ((i * 57) % 60),
		apr: 45 + ((i * 23) % 50),
		may: 38 + ((i * 31) % 50),
		jun: 52 + ((i * 13) % 50),
		second: 135 + ((i * 67) % 60)
	}));
</script>

<Grid
	items={stores}
	aria-label="Sales per quarter"
	class="demo-grid"
	{headerGroups}
	columnGroups={[
		{
			id: 'q1',
			header: 'First quarter',
			columns: [
				{ column: 'jan', show: 'open' },
				{ column: 'feb', show: 'open' },
				{ column: 'mar', show: 'open' },
				'first'
			]
		},
		{
			id: 'q2',
			header: 'Second quarter',
			columns: [
				{ column: 'apr', show: 'open' },
				{ column: 'may', show: 'open' },
				{ column: 'jun', show: 'open' },
				'second'
			]
		}
	]}
	columns={[
		{ accessorKey: 'city', header: 'City', rowHeader: true, width: 130, pin: 'left' },
		{ accessorKey: 'jan', header: 'Jan', align: 'right', width: 76 },
		{ accessorKey: 'feb', header: 'Feb', align: 'right', width: 76 },
		{ accessorKey: 'mar', header: 'Mar', align: 'right', width: 76 },
		{ accessorKey: 'first', header: 'Total', align: 'right', width: 90 },
		{ accessorKey: 'apr', header: 'Apr', align: 'right', width: 76 },
		{ accessorKey: 'may', header: 'May', align: 'right', width: 76 },
		{ accessorKey: 'jun', header: 'Jun', align: 'right', width: 76 },
		{ accessorKey: 'second', header: 'Total', align: 'right', width: 90 }
	]}
/>
