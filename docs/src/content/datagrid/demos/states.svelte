<script lang="ts">
	import { Toggle, ToggleGroup } from '@human-kit/ui';
	import { Grid } from '@human-kit/ui/grid';
	import { overlays } from '@human-kit/ui/grid/overlays';

	const clients = ['Aurora', 'Borealis', 'Cumulus', 'Delta', 'Equinox', 'Fathom', 'Granite'];
	const countries = ['Argentina', 'Brazil', 'Chile', 'Peru'];
	const states = ['Paid', 'Open', 'Late'];
	const orders = Array.from({ length: 40 }, (_, i) => ({
		id: i + 1,
		client: `${clients[(i * 3) % 7]} ${1 + (i % 40)}`,
		country: countries[(i * 7) % 4],
		status: states[(i * 5) % 3],
		units: 1 + ((i * 13) % 20),
		total: 40 + ((i * 7919) % 8000) / 4
	}));

	const phases = ['ready', 'loading', 'reloading', 'error', 'empty'] as const;
	let phase = $state<(typeof phases)[number]>('loading');
	const items = $derived(phase === 'ready' || phase === 'reloading' ? orders : []);
</script>

<div class="flex w-full min-w-0 flex-col gap-3">
	<div>
		<ToggleGroup.Root
			value={[phase]}
			onChange={([next]) => (phase = phases.find((option) => option === next) ?? phase)}
			disallowEmptySelection
			aria-label="State of the rows"
			class="inline-flex border border-neutral-300 p-0.5 dark:border-neutral-700"
		>
			{#each phases as option (option)}
				<Toggle.Root
					value={option}
					class="inline-flex h-7 items-center px-2 text-sm text-neutral-600 capitalize transition-colors duration-100 outline-none data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid data-[selected=true]:bg-neutral-900 data-[selected=true]:text-white pointer-coarse:h-9 dark:text-neutral-300 dark:data-[focus-visible=true]:outline-white dark:data-[selected=true]:bg-white dark:data-[selected=true]:text-neutral-900"
				>
					{option}
				</Toggle.Root>
			{/each}
		</ToggleGroup.Root>
	</div>

	<Grid
		{items}
		aria-label="Orders"
		class="demo-grid"
		style="height: 280px"
		{overlays}
		loading={phase === 'loading' || phase === 'reloading'}
		loadError={phase === 'error'}
		onRetry={() => (phase = 'ready')}
		empty="No orders yet."
		columns={[
			{ accessorKey: 'client', header: 'Client', rowHeader: true, width: '1fr', minWidth: 120 },
			{ accessorKey: 'country', header: 'Country', width: 120 },
			{ accessorKey: 'units', header: 'Units', align: 'right', width: 90 }
		]}
	/>
</div>
