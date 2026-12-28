<script lang="ts">
	import { cellFlash } from './flash/index.js';
	import { transactions } from './transactions/index.js';
	import { multiSort } from './sort/index.js';
	import { Grid, gridFor } from './index.js';

	const rows = Array.from({ length: 500 }, (_, i) => ({ id: i, name: `Row ${i}`, price: 100 }));
	const grid = gridFor(() => rows, { cellFlash, transactions, sorting: multiSort });
	Object.assign(globalThis, {
		liveTest: {
			grid
		}
	});
</script>

<Grid
	{grid}
	aria-label="Prices"
	style="height:300px;width:500px"
	rowHeight={30}
	columns={[
		{ accessorKey: 'name', header: 'Name', width: 150, sortable: true },
		{ accessorKey: 'price', header: 'Price', width: 150, align: 'right', flash: 'arrow' }
	]}
/>
