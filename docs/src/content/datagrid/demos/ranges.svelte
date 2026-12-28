<script lang="ts">
	import { Grid, gridFor } from '@human-kit/ui/grid';
	import { applyEdits, editing } from '@human-kit/ui/grid/edit';
	import { ranges } from '@human-kit/ui/grid/range';
	import { GridStatusBar } from '@human-kit/ui/grid/status-bar';

	const cities = ['Buenos Aires', 'São Paulo', 'Santiago', 'Lima', 'Montevideo', 'Bogotá', 'Quito'];
	let plan = $state.raw(
		cities.map((city, i) => ({
			id: i + 1,
			city,
			jan: 40 + ((i * 17) % 50),
			feb: 35 + ((i * 29) % 50),
			mar: 50 + ((i * 11) % 50),
			apr: 45 + ((i * 23) % 50)
		}))
	);

	const grid = gridFor(() => plan, { editing, ranges });
</script>

<div class="flex w-full min-w-0 flex-col">
	<Grid
		{grid}
		aria-label="Plan of sales"
		class="demo-grid"
		onEdit={(edits) => (plan = applyEdits(plan, edits))}
		columns={[
			{ accessorKey: 'city', header: 'City', rowHeader: true, width: '1fr', minWidth: 110 },
			{ accessorKey: 'jan', header: 'Jan', align: 'right', width: 84, edit: { min: 0 } },
			{ accessorKey: 'feb', header: 'Feb', align: 'right', width: 84, edit: { min: 0 } },
			{ accessorKey: 'mar', header: 'Mar', align: 'right', width: 84, edit: { min: 0 } },
			{ accessorKey: 'apr', header: 'Apr', align: 'right', width: 84, edit: { min: 0 } }
		]}
	/>
	<GridStatusBar {grid} />
</div>
