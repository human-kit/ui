<script lang="ts">
	import { Grid } from './index.js';
	const rows = Array.from({ length: 120 }, (_, i) => ({
		id: `row-${String(i + 1).padStart(3, '0')}`,
		email: `user${i + 1}@example.com`,
		group: i % 2 ? 'Admin' : 'Developer'
	}));
</script>

<Grid
	items={rows}
	aria-label="Virtualized users table"
	style="max-height:240px"
	rowAttributes={(r) => ({ 'data-item-id': r.id })}
	columns={[
		{ id: 'email', header: 'Email', rowHeader: true },
		{ id: 'group', header: 'Group' }
	]}
/>
