<script lang="ts">
	import { Button, Toggle, ToggleGroup } from '@human-kit/ui';
	import { Grid, gridFor } from '@human-kit/ui/grid';
	import { applyEdits, editing } from '@human-kit/ui/grid/edit';

	const names = ['Chair', 'Desk', 'Lamp', 'Screen', 'Shelf', 'Stool', 'Table', 'Rug'];
	let products = $state.raw(
		names.map((name, i) => ({ id: i + 1, name, price: 40 + i * 25, stock: (i * 7) % 30 }))
	);

	const grid = gridFor(() => products, { editing });
	const modes = ['cell', 'row', 'batch'] as const;
	let mode = $state<(typeof modes)[number]>('cell');
	let saves = $state(0);

	const button =
		'inline-flex h-8 items-center border border-neutral-300 bg-white px-3 text-sm text-neutral-900 transition-colors duration-100 outline-none hover:bg-neutral-100 aria-disabled:opacity-40 aria-disabled:hover:bg-white data-pressed:bg-neutral-200 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid pointer-coarse:h-10 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:hover:bg-neutral-800 dark:aria-disabled:hover:bg-neutral-900 dark:data-pressed:bg-neutral-700 dark:data-[focus-visible=true]:outline-white';
</script>

<div class="flex w-full min-w-0 flex-col gap-3">
	<div class="flex flex-wrap items-center gap-2">
		<ToggleGroup.Root
			value={[mode]}
			onChange={([next]) => (mode = modes.find((option) => option === next) ?? mode)}
			disallowEmptySelection
			aria-label="How the edits save"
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
		<Button.Root
			disabled={!grid.edit.canUndo}
			focusableWhenDisabled
			onclick={() => grid.edit.undo()}
			class={button}
		>
			Undo
		</Button.Root>
		<Button.Root
			disabled={!grid.edit.canRedo}
			focusableWhenDisabled
			onclick={() => grid.edit.redo()}
			class={button}
		>
			Redo
		</Button.Root>
		{#if mode === 'batch'}
			<Button.Root onclick={() => grid.edit.apply()} class={button}>Save all</Button.Root>
			<Button.Root onclick={() => grid.edit.discard()} class={button}>Discard</Button.Root>
		{/if}
		<span role="status" class="text-sm text-neutral-600 dark:text-neutral-400">{saves} saves</span>
	</div>

	<Grid
		{grid}
		aria-label="Products"
		class="demo-grid"
		editMode={mode}
		onEdit={(edits) => {
			products = applyEdits(products, edits);
			saves += 1;
		}}
		columns={[
			{
				accessorKey: 'name',
				header: 'Name',
				rowHeader: true,
				width: '1fr',
				minWidth: 120,
				edit: { required: true }
			},
			{ accessorKey: 'price', header: 'Price', align: 'right', width: 110, edit: { min: 1 } },
			{ accessorKey: 'stock', header: 'Stock', align: 'right', width: 110, edit: { min: 0 } }
		]}
	/>
</div>
