<script lang="ts">
	import { Chart } from '@human-kit/ui';

	const data = [
		{ id: 'Museum' },
		{ id: 'Collection', of: 'Museum' },
		{ id: 'Paintings', of: 'Collection' },
		{ id: 'Drawings', of: 'Collection' },
		{ id: 'Restoration', of: 'Collection' },
		{ id: 'Public', of: 'Museum' },
		{ id: 'Tours', of: 'Public' },
		{ id: 'School', of: 'Public' },
		{ id: 'Shop', of: 'Public' },
		{ id: 'Building', of: 'Museum' },
		{ id: 'Security', of: 'Building' },
		{ id: 'Garden', of: 'Building' }
	];
</script>

<Chart.Root height={280} class="demo-chart">
	<Chart.Title>The teams of a museum</Chart.Title>
	<Chart.Plot>
		<Chart.Tree {data} key="id" parent="of" />
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>
