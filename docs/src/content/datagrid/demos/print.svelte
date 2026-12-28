<script lang="ts">
	import { Button } from '@human-kit/ui';
	import { Grid, gridFor } from '@human-kit/ui/grid';
	import { printing } from '@human-kit/ui/grid/print';

	const clients = ['Aurora', 'Borealis', 'Cumulus', 'Delta', 'Equinox', 'Fathom', 'Granite'];
	const countries = ['Argentina', 'Brazil', 'Chile', 'Peru'];
	const states = ['Paid', 'Open', 'Late'];
	const orders = Array.from({ length: 120 }, (_, i) => ({
		id: i + 1,
		client: `${clients[(i * 3) % 7]} ${1 + (i % 40)}`,
		country: countries[(i * 7) % 4],
		status: states[(i * 5) % 3],
		units: 1 + ((i * 13) % 20),
		total: 40 + ((i * 7919) % 8000) / 4
	}));

	const grid = gridFor(orders, { printing });

	const button =
		'inline-flex h-8 items-center border border-neutral-300 bg-white px-3 text-sm text-neutral-900 transition-colors duration-100 outline-none hover:bg-neutral-100 aria-disabled:opacity-40 aria-disabled:hover:bg-white data-pressed:bg-neutral-200 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid pointer-coarse:h-10 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:hover:bg-neutral-800 dark:aria-disabled:hover:bg-neutral-900 dark:data-pressed:bg-neutral-700 dark:data-[focus-visible=true]:outline-white';
</script>

<div class="flex w-full min-w-0 flex-col gap-3">
	<div>
		<Button.Root onclick={() => grid.print()} class={button}>Print all the rows</Button.Root>
	</div>

	<Grid
		{grid}
		aria-label="Orders"
		class="demo-grid"
		style="height: 240px"
		columns={[
			{ accessorKey: 'client', header: 'Client', rowHeader: true, width: '1fr', minWidth: 120 },
			{ accessorKey: 'country', header: 'Country', width: 120 },
			{ accessorKey: 'units', header: 'Units', align: 'right', width: 90 }
		]}
	/>
</div>
