<script lang="ts">
	import { headerGroups } from './header-groups/index.js';
	import { rowPinning } from './pin-rows/index.js';
	import { rowNumbers } from './row-numbers/index.js';
	import { rowSpanning } from './row-span/index.js';
	import { Grid } from './index.js';

	const rows = Array.from({ length: 200 }, (_, i) => ({
		id: i,
		country: ['Chile', 'Peru', 'Spain'][Math.floor(i / 4) % 3],
		name: `Person ${i}`,
		sales: i
	}));
	let goals = $state.raw([{ id: -1, country: 'Goal', name: 'Month', sales: 100 }]);
	const totals = [{ id: -2, country: 'Total', name: '200 rows', sales: 19900 }];
	Object.assign(globalThis, {
		fixedTest: {
			setGoal(sales: number) {
				goals = [{ ...goals[0], sales }];
			},
			clear() {
				goals = [];
			}
		}
	});
</script>

<Grid
	items={rows}
	{headerGroups}
	{rowPinning}
	{rowSpanning}
	pinnedTopRows={goals}
	pinnedBottomRows={totals}
	columnGroups={[{ id: 'who', header: 'Who', columns: ['country', 'name'] }]}
	aria-label="Sales"
	locale="en-US"
	style="height:320px;width:520px"
	rowHeight={30}
	columns={[
		rowNumbers(),
		{ accessorKey: 'country', header: 'Country', width: 140, rowSpan: true },
		{ accessorKey: 'name', header: 'Name', width: 160 },
		{ accessorKey: 'sales', header: 'Sales', width: 140, align: 'right' }
	]}
/>
