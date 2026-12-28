<script lang="ts">
	import { exporting } from './export/index.js';
	import { GridImport, importerFor } from './import/index.js';
	import { defineColumns, Grid, gridFor } from './index.js';

	type Order = {
		client: string;
		total: number;
		share: number;
		date: string;
		due: Date;
		state: 'paid' | 'open';
		active: boolean;
	};
	let { locale }: { locale: string } = $props();

	const items: Order[] = [
		{
			client: 'Panadería Güemes; "La 1.ª", S.A.',
			total: 1234567.89,
			share: 0.25,
			date: '2024-03-09',
			due: new Date(2024, 11, 31),
			state: 'paid',
			active: true
		},
		{
			client: '=1+1',
			total: -0.5,
			share: 1,
			date: '2024-11-02',
			due: new Date(2024, 0, 2, 13, 30),
			state: 'open',
			active: false
		}
	];
	const money = $derived(new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' }));
	const percent = $derived(new Intl.NumberFormat(locale, { style: 'percent' }));
	const columns = defineColumns(items, [
		{ accessorKey: 'client', header: 'Client' },
		{ accessorKey: 'total', header: 'Total', format: (value) => money.format(value) },
		{ accessorKey: 'share', header: 'Share', format: (value) => percent.format(value) },
		{
			accessorKey: 'date',
			header: 'Date',
			filter: 'date',
			format: (value) => value.split('-').reverse().join('.')
		},
		{ accessorKey: 'due', header: 'Due' },
		{
			accessorKey: 'state',
			header: 'State',
			edit: {
				options: [
					{ value: 'paid', label: 'Settled' },
					{ value: 'open', label: 'Pending' }
				]
			},
			format: (value) => (value === 'paid' ? 'Settled' : 'Pending')
		},
		{ accessorKey: 'active', header: 'Active' }
	]);

	const grid = gridFor(items, { exporting }, columns);
	const importer = importerFor();
	const results: unknown[] = [];
	(globalThis as unknown as { roundTrip: unknown }).roundTrip = {
		items,
		results,
		grid,
		start: (file: File) => importer.start(file)
	};
</script>

<Grid {grid} {locale} aria-label="Orders" style="height: 200px" />
<GridImport
	{importer}
	trigger={false}
	{items}
	{columns}
	{locale}
	onImport={(result) => {
		results.push(result);
	}}
/>
