<script lang="ts">
	import { Toggle, ToggleGroup } from '@human-kit/ui';
	import { Grid, keySet } from '@human-kit/ui/grid';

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

	const modes = ['multiple', 'single', 'none'] as const;
	const behaviors = ['toggle', 'replace', 'checkbox'] as const;
	let mode = $state<(typeof modes)[number]>('multiple');
	let behavior = $state<(typeof behaviors)[number]>('toggle');
	let selected = $state.raw(keySet([1, 4]));
</script>

<div class="flex w-full min-w-0 flex-col gap-3">
	<div class="flex flex-wrap items-center gap-2">
		<ToggleGroup.Root
			value={[mode]}
			onChange={([next]) => (mode = modes.find((option) => option === next) ?? mode)}
			disallowEmptySelection
			aria-label="Selection mode"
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
		<ToggleGroup.Root
			value={[behavior]}
			onChange={([next]) => (behavior = behaviors.find((option) => option === next) ?? behavior)}
			disallowEmptySelection
			aria-label="What a click does"
			class="inline-flex border border-neutral-300 p-0.5 dark:border-neutral-700"
		>
			{#each behaviors as option (option)}
				<Toggle.Root
					value={option}
					class="inline-flex h-7 items-center px-2.5 text-sm text-neutral-600 capitalize transition-colors duration-100 outline-none data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid data-[selected=true]:bg-neutral-900 data-[selected=true]:text-white pointer-coarse:h-9 dark:text-neutral-300 dark:data-[focus-visible=true]:outline-white dark:data-[selected=true]:bg-white dark:data-[selected=true]:text-neutral-900"
				>
					{option}
				</Toggle.Root>
			{/each}
		</ToggleGroup.Root>
		<span role="status" class="text-sm text-neutral-600 dark:text-neutral-400">
			{selected.size} selected
		</span>
	</div>

	<Grid
		items={orders}
		aria-label="Orders"
		class="demo-grid"
		style="height: 320px"
		selectionMode={mode}
		selectionBehavior={behavior}
		bind:selectedKeys={selected}
		isRowDisabled={(order) => order.status === 'Late'}
		columns={[
			{ id: 'select', kind: 'selection', width: 44 },
			{ accessorKey: 'client', header: 'Client', rowHeader: true, width: '1fr', minWidth: 120 },
			{ accessorKey: 'country', header: 'Country', width: 120 },
			{ accessorKey: 'status', header: 'Status', width: 90 }
		]}
	/>
</div>
