<script lang="ts">
	import { Toggle, ToggleGroup } from '@human-kit/ui';
	import { Grid } from '@human-kit/ui/grid';

	const clients = ['Aurora', 'Borealis', 'Cumulus', 'Delta', 'Equinox', 'Fathom', 'Granite'];
	const countries = ['Argentina', 'Brazil', 'Chile', 'Peru'];
	const states = ['Paid', 'Open', 'Late'];
	const orders = Array.from({ length: 100 }, (_, i) => ({
		id: i + 1,
		client: `${clients[(i * 3) % 7]} ${1 + (i % 40)}`,
		country: countries[(i * 7) % 4],
		status: states[(i * 5) % 3],
		units: 1 + ((i * 13) % 20),
		total: 40 + ((i * 7919) % 8000) / 4
	}));

	const modes = ['grid', 'row', 'none'] as const;
	let mode = $state<(typeof modes)[number]>('grid');
	let last = $state('Nothing yet');
</script>

<div class="flex w-full min-w-0 flex-col gap-3">
	<div class="flex flex-wrap items-center gap-2">
		<ToggleGroup.Root
			value={[mode]}
			onChange={([next]) => (mode = modes.find((option) => option === next) ?? mode)}
			disallowEmptySelection
			aria-label="Keyboard navigation"
			class="inline-flex border border-neutral-300 p-0.5 dark:border-neutral-700"
		>
			{#each modes as option (option)}
				<Toggle.Root
					value={option}
					class="inline-flex h-7 items-center px-2.5 text-sm text-neutral-600 capitalize transition-colors duration-100 outline-none data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid data-[selected=true]:bg-neutral-900 data-[selected=true]:text-white pointer-coarse:h-9 dark:text-neutral-300 dark:data-[focus-visible=true]:outline-white dark:data-[selected=true]:bg-white dark:data-[selected=true]:text-neutral-900"
				>
					{option}
				</Toggle.Root>
			{/each}
		</ToggleGroup.Root>
		<span role="status" class="text-sm text-neutral-600 dark:text-neutral-400">{last}</span>
	</div>

	<Grid
		items={orders}
		aria-label="Orders"
		class="demo-grid"
		style="height: 280px"
		keyboardNavigation={mode}
		onRowAction={(key) => (last = `Opened the order ${key}`)}
		columns={[
			{
				accessorKey: 'client',
				header: 'Client',
				rowHeader: true,
				sortable: true,
				width: '1fr',
				minWidth: 120
			},
			{ accessorKey: 'country', header: 'Country', sortable: true, width: 120 },
			{ accessorKey: 'units', header: 'Units', sortable: true, align: 'right', width: 90 }
		]}
	/>
</div>
