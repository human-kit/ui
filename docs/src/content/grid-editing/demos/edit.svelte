<script lang="ts">
	import { Button, Rating, Select, Switch } from '@human-kit/ui';
	import { Grid, gridFor } from '@human-kit/ui/grid';
	import { applyEdits, editing } from '@human-kit/ui/grid/edit';
	import { ranges } from '@human-kit/ui/grid/range';
	import Check from '@lucide/svelte/icons/check';
	import Star from '@lucide/svelte/icons/star';

	const names = ['Desk lamp', 'Keyboard', 'Monitor arm', 'Notebook', 'Webcam', 'USB hub', 'Chair'];
	const states = [
		{ id: 'Draft', name: 'Draft' },
		{ id: 'Active', name: 'Active' },
		{ id: 'Archived', name: 'Archived' }
	];

	const suppliers = [
		'Acme',
		'Borealis',
		'Cumulus',
		'Delta',
		'Equinox',
		'Fathom',
		'Granite',
		'Horizon'
	];

	let products = $state.raw(
		Array.from({ length: 40 }, (_, i) => ({
			id: i + 1,
			name: `${names[i % 7]} ${i + 1}`,
			price: 12 + ((i * 29) % 90),
			stock: (i * 17) % 60,
			status: states[i % 3].id,
			supplier: suppliers[(i * 5) % 8],
			rating: 1 + ((i * 3) % 5),
			online: i % 4 !== 0
		}))
	);
	let fail = $state(false);
	let saved = $state('Double-click a cell, or tap it two times.');

	const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
	const grid = gridFor(() => products, { editing, ranges });

	const button =
		'inline-flex h-8 items-center border border-neutral-300 bg-white px-3 text-sm text-neutral-900 transition-colors duration-100 outline-none hover:bg-neutral-100 aria-disabled:opacity-40 aria-disabled:hover:bg-white data-pressed:bg-neutral-200 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid pointer-coarse:h-10 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:hover:bg-neutral-800 dark:aria-disabled:hover:bg-neutral-900 dark:data-pressed:bg-neutral-700 dark:data-[focus-visible=true]:outline-white';
</script>

<div class="flex w-full min-w-0 flex-col gap-3">
	<div class="flex flex-wrap items-center gap-2">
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
		<div class="ms-auto flex items-center gap-2 text-sm text-neutral-900 dark:text-white">
			<Switch.Root
				id="grid-fail"
				checked={fail}
				onCheckedChange={(next) => (fail = next)}
				class="touch-target group inline-flex h-4.5 w-7.5 shrink-0 cursor-pointer items-center border border-transparent bg-neutral-500 p-px transition-colors duration-100 outline-none data-[checked=true]:bg-neutral-900 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid dark:data-[checked=true]:bg-white dark:data-[focus-visible=true]:outline-white"
			>
				<Switch.Thumb
					class="block size-3.5 bg-white transition-transform duration-150 group-data-[checked=true]:translate-x-3 rtl:group-data-[checked=true]:-translate-x-3 motion-reduce:transition-none dark:bg-neutral-900"
				/>
			</Switch.Root>
			<label for="grid-fail" class="cursor-pointer select-none">Server fails</label>
		</div>
	</div>

	<Grid
		{grid}
		aria-label="Products"
		class="demo-grid"
		style="height: 340px"
		rowHeight={36}
		onEdit={async (edits) => {
			saved = 'Saving…';
			await new Promise((resolve) => setTimeout(resolve, 600));
			if (fail) {
				saved = 'Not saved. The old value is back.';
				throw new Error('The server refused the change.');
			}
			products = applyEdits(products, edits);
			saved = `Saved ${edits.length === 1 ? '1 row' : `${edits.length} rows`}.`;
		}}
		columns={[
			{
				accessorKey: 'name',
				header: 'Product',
				rowHeader: true,
				width: '1fr',
				minWidth: 160,
				edit: { required: true }
			},
			{
				accessorKey: 'price',
				header: 'Price',
				align: 'right',
				width: 90,
				format: (price) => money.format(price),
				edit: { min: 0 }
			},
			{
				accessorKey: 'stock',
				header: 'Stock',
				align: 'right',
				width: 80,
				edit: {
					min: 0,
					validate: (stock) => Number.isInteger(stock) || 'Use a whole number.'
				}
			},
			{ accessorKey: 'status', header: 'Status', width: 110, edit: true },
			{
				accessorKey: 'supplier',
				header: 'Supplier',
				width: 130,
				edit: { options: suppliers, search: true }
			},
			{ accessorKey: 'rating', header: 'Rating', width: 110, edit: true },
			{ accessorKey: 'online', header: 'Online', width: 70, edit: true }
		]}
	>
		{#snippet cell_rating({ value })}
			<span class="flex h-full items-center gap-0.5" aria-hidden="true">
				{#each { length: 5 } as _, index (index)}
					<Star
						class="size-3.5 {index < value
							? 'fill-amber-400 text-amber-400'
							: 'text-neutral-300 dark:text-neutral-600'}"
					/>
				{/each}
			</span>
			<span class="sr-only">{value} of 5</span>
		{/snippet}
		{#snippet edit_rating({ value, set })}
			<Rating.Root
				{value}
				onChange={(next) => set(next)}
				allowClear={false}
				aria-label="Rating"
				class="flex size-full items-center gap-0.5"
			>
				{#each { length: 5 } as _, index (index)}
					<Rating.Item
						class="group cursor-pointer outline-none data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid dark:data-[focus-visible=true]:outline-white"
					>
						<Star
							class="size-3.5 text-neutral-300 group-data-highlighted:fill-amber-400 group-data-highlighted:text-amber-400 dark:text-neutral-600"
						/>
					</Rating.Item>
				{/each}
			</Rating.Root>
		{/snippet}
		{#snippet edit_status({ value, set, commit })}
			<Select.Root
				{value}
				items={states}
				defaultOpen
				aria-label="Status"
				onChange={(next) => {
					if (typeof next !== 'string') return;
					set(next);
					commit();
				}}
			>
				<Select.Trigger
					class="-mx-2 flex h-full w-[calc(100%+1rem)] items-center justify-between gap-1 px-2 text-start outline-none"
				>
					<Select.Value />
				</Select.Trigger>
				<Select.Popover
					class="min-w-(--trigger-width) border border-neutral-200 bg-white p-1 shadow-md dark:border-neutral-800 dark:bg-neutral-900"
				>
					<Select.List class="outline-none">
						{#each states as option (option.id)}
							<Select.Item
								id={option.id}
								class="group flex cursor-default items-center justify-between gap-3 px-2 py-1.5 text-sm text-neutral-900 outline-none data-focused:bg-neutral-100 dark:text-white dark:data-focused:bg-neutral-800"
							>
								{option.name}
								<Check class="invisible size-3.5 group-data-[selected=true]:visible" />
							</Select.Item>
						{/each}
					</Select.List>
				</Select.Popover>
			</Select.Root>
		{/snippet}
		{#snippet rangeStatus({ count, sum, avg })}
			<!-- The line below keeps the place of this one, so nothing moves when it comes. -->
			<p
				class="mt-2 -mb-9 h-4 truncate text-xs text-neutral-600 tabular-nums dark:text-neutral-400"
			>
				Cells: {count} · Sum: {sum} · Average: {avg === null ? '-' : avg.toFixed(2)}
			</p>
		{/snippet}
	</Grid>

	<p role="status" class="mt-6 text-sm text-neutral-600 dark:text-neutral-400">{saved}</p>
</div>
