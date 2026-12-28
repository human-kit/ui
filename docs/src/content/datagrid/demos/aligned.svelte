<script lang="ts">
	import { defineColumn, defineColumns, Grid } from '@human-kit/ui/grid';
	import { gridAlignment } from '@human-kit/ui/grid/align';

	const months = [
		'Jan',
		'Feb',
		'Mar',
		'Apr',
		'May',
		'Jun',
		'Jul',
		'Aug',
		'Sep',
		'Oct',
		'Nov',
		'Dec'
	];
	const plan = (factor: number) =>
		['Buenos Aires', 'Santiago', 'Lima'].map((city, c) => ({
			id: city,
			city,
			months: months.map((_, m) => Math.round((40 + ((c * 37 + m * 23) % 60)) * factor))
		}));
	const sold = plan(1);
	const target = plan(1.15);

	const together = gridAlignment();
	const columns = defineColumns(sold, [
		{
			accessorKey: 'city',
			header: 'City',
			rowHeader: true,
			pin: 'left',
			resizable: true,
			defaultWidth: 120
		},
		...months.map((month, m) =>
			defineColumn(sold, {
				id: month,
				header: month,
				align: 'right',
				resizable: true,
				defaultWidth: 84,
				accessor: (row) => row.months[m]
			})
		)
	]);
</script>

<div class="flex w-full min-w-0 flex-col gap-3">
	<Grid items={sold} {columns} aligned={together} aria-label="Sold" class="demo-grid" />
	<Grid items={target} {columns} aligned={together} aria-label="Target" class="demo-grid" />
</div>
