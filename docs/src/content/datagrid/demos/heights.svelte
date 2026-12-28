<script lang="ts">
	import { Toggle, ToggleGroup } from '@human-kit/ui';
	import { Grid } from '@human-kit/ui/grid';

	const texts = [
		'Leave it at the door.',
		'Call before you deliver. The bell does not work, and the entrance is at the back of the building.',
		'Fragile. Keep it flat, do not put other boxes on top of it, and take a picture of the box when you leave it.'
	];
	const orders = Array.from({ length: 200 }, (_, i) => ({
		id: i + 1,
		client: `Client ${i + 1}`,
		note: texts[(i * 5) % 3]
	}));

	const heights = ['auto', 'low', 'tall'] as const;
	let height = $state<(typeof heights)[number]>('auto');
	const pixels = { auto: 'auto', low: 28, tall: 56 } as const;
</script>

<div class="flex w-full min-w-0 flex-col gap-3">
	<div>
		<ToggleGroup.Root
			value={[height]}
			onChange={([next]) => (height = heights.find((option) => option === next) ?? height)}
			disallowEmptySelection
			aria-label="Row height"
			class="inline-flex border border-neutral-300 p-0.5 dark:border-neutral-700"
		>
			{#each heights as option (option)}
				<Toggle.Root
					value={option}
					class="inline-flex h-7 items-center px-2.5 text-sm text-neutral-600 capitalize transition-colors duration-100 outline-none data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid data-[selected=true]:bg-neutral-900 data-[selected=true]:text-white pointer-coarse:h-9 dark:text-neutral-300 dark:data-[focus-visible=true]:outline-white dark:data-[selected=true]:bg-white dark:data-[selected=true]:text-neutral-900"
				>
					{option}
				</Toggle.Root>
			{/each}
		</ToggleGroup.Root>
	</div>

	<Grid
		items={orders}
		aria-label="Delivery notes"
		class="demo-grid"
		style="height: 320px"
		rowHeight={pixels[height]}
		columns={[
			{ accessorKey: 'client', header: 'Client', rowHeader: true, width: 110 },
			{ accessorKey: 'note', header: 'Note', width: '1fr', minWidth: 160 }
		]}
	/>
</div>
