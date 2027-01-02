<script lang="ts">
	import { Chart } from '@human-kit/ui';

	const rows = [
		{ id: 'compute', name: 'Compute' },
		{ id: 'servers', parent: 'compute', name: 'Servers', cost: 420 },
		{ id: 'functions', parent: 'compute', name: 'Functions', cost: 180 },
		{ id: 'builds', parent: 'compute', name: 'Builds', cost: 90 },
		{ id: 'storage', name: 'Storage' },
		{ id: 'database', parent: 'storage', name: 'Database', cost: 260 },
		{ id: 'files', parent: 'storage', name: 'Files', cost: 140 },
		{ id: 'backups', parent: 'storage', name: 'Backups', cost: 60 },
		{ id: 'network', name: 'Network' },
		{ id: 'transfer', parent: 'network', name: 'Transfer', cost: 150 },
		{ id: 'domains', parent: 'network', name: 'Domains', cost: 30 },
		{ id: 'tools', name: 'Tools' },
		{ id: 'monitoring', parent: 'tools', name: 'Monitoring', cost: 110 },
		{ id: 'email', parent: 'tools', name: 'Email', cost: 45 }
	];
	const dollars = { style: 'currency', currency: 'USD', maximumFractionDigits: 0 } as const;
</script>

<Chart.Root height={340} class="demo-chart">
	<Chart.Title>Monthly cost of the platform</Chart.Title>
	<Chart.Plot>
		<Chart.Treemap
			data={rows}
			key="id"
			parent="parent"
			value="cost"
			label="name"
			valueLabel="Cost"
			valueFormat={dollars}
			radius={4}
		/>
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>
