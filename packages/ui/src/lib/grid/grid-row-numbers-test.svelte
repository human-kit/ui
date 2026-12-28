<script lang="ts">
	import { Grid } from './index.js';
	import { rowNumbers } from './row-numbers/index.js';

	let { count, pin }: { count: number; pin?: 'left' | false } = $props();
	const items = $derived(Array.from({ length: count }, (_, i) => ({ id: i + 1 })));
</script>

<Grid
	{items}
	aria-label="Numbers"
	style="height: 200px; width: 400px"
	columns={[rowNumbers({ locale: 'en-US', pin }), { accessorKey: 'id' }]}
/>
