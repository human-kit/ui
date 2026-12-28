<script lang="ts">
	import { Grid } from './index.js';
	const items = Array.from({ length: 30 }, (_, id) => ({ id }));
	const columns = Array.from({ length: 20 }, (_, k) => ({
		id: `c${k}`,
		width: 120,
		interactive: true,
		renderCell: field
	}));
</script>

{#snippet field({ row, id }: { row: { id: number }; id: string })}
	<input aria-label="{id} {row.id}" />
{/snippet}

<Grid
	{items}
	{columns}
	aria-label="Lines"
	keyboardNavigation="none"
	style="width:400px;height:300px"
/>
