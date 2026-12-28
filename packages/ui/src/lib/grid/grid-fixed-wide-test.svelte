<script lang="ts">
	import { rowPinning } from './pin-rows/index.js';
	import { Grid } from './index.js';

	const rows = Array.from({ length: 20 }, (_, i) => ({ id: i, name: `Person ${i}` }));
	const goals = [{ id: -1, name: 'Goal' }];
	const months = Array.from({ length: 40 }, (_, i) => ({
		id: `m${i}`,
		header: `M ${i}`,
		width: 100,
		accessor: (row: (typeof rows)[number]) => `${row.name} ${i}`
	}));
</script>

<Grid
	items={rows}
	{rowPinning}
	pinnedTopRows={goals}
	pinnedBottomRows={goals}
	aria-label="Months"
	style="height:320px;width:520px"
	columns={[
		{ accessorKey: 'name', header: 'Name', width: 120, pin: 'left' },
		...months,
		{ accessorKey: 'id', header: 'Id', width: 80, pin: 'right' }
	]}
/>
