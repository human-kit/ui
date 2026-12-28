<script lang="ts">
	import { Grid } from './index.js';
	import { sparklineCell, sparklineCellFor } from '../chart/sparkline/index.js';

	const items = [{ id: 1, t: 'Ada', s: 'Grace', sales: [1, 3, 2] }];
</script>

{#snippet own()}<em>component</em>{/snippet}

<Grid
	{items}
	aria-label="Kinds"
	style="width:600px;height:200px"
	columns={[
		{ accessorKey: 't', width: 100 },
		{ accessorKey: 's', width: 100 },
		{ accessorKey: 'sales', width: 100, cell: sparklineCell() },
		{ id: 'again', width: 100, cell: sparklineCellFor(items, 'sales', { type: 'area' }) },
		{ id: 'won', width: 100, cell: sparklineCell(), renderCell: own }
	]}
>
	{#snippet cell_t({ value })}<b>snippet {value}</b>{/snippet}
	{#snippet cell_s({ value })}<b>snippet {value}</b>{/snippet}
	{#snippet header_t()}<i>head t</i>{/snippet}
	{#snippet header_s()}<i>head s</i>{/snippet}
</Grid>
