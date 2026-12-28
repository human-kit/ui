<script lang="ts">
	import { Button } from '@human-kit/ui';
	import { Grid, gridFor } from '@human-kit/ui/grid';
	import { gridTools } from '@human-kit/ui/grid/agent';
	import { filtering } from '@human-kit/ui/grid/filter';

	const clients = ['Aurora', 'Borealis', 'Cumulus', 'Delta', 'Equinox', 'Fathom', 'Granite'];
	const countries = ['Argentina', 'Brazil', 'Chile', 'Peru'];
	const states = ['Paid', 'Open', 'Late'];
	const orders = Array.from({ length: 200 }, (_, i) => ({
		id: i + 1,
		client: `${clients[(i * 3) % 7]} ${1 + (i % 40)}`,
		country: countries[(i * 7) % 4],
		status: states[(i * 5) % 3],
		units: 1 + ((i * 13) % 20),
		total: 40 + ((i * 7919) % 8000) / 4
	}));

	const grid = gridFor(orders, { filtering });
	let answer = $state('Press a button. It calls a tool, as an agent does.');

	const call = async (name: string, input: Record<string, unknown>) => {
		const tool = gridTools(grid, { name: 'orders' }).find((tool) => tool.name === `orders_${name}`);
		answer = JSON.stringify(await tool?.execute(input));
	};

	const button =
		'inline-flex h-8 items-center border border-neutral-300 bg-white px-3 text-sm text-neutral-900 transition-colors duration-100 outline-none hover:bg-neutral-100 aria-disabled:opacity-40 aria-disabled:hover:bg-white data-pressed:bg-neutral-200 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid pointer-coarse:h-10 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:hover:bg-neutral-800 dark:aria-disabled:hover:bg-neutral-900 dark:data-pressed:bg-neutral-700 dark:data-[focus-visible=true]:outline-white';
</script>

<div class="flex w-full min-w-0 flex-col gap-3">
	<div class="flex flex-wrap items-center gap-2">
		<Button.Root
			onclick={() => call('sort', { column: 'units', direction: 'descending' })}
			class={button}
		>
			Sort by units
		</Button.Root>
		<Button.Root
			onclick={() =>
				call('filter', { conditions: [{ column: 'country', op: 'equals', value: 'Chile' }] })}
			class={button}
		>
			Only Chile
		</Button.Root>
		<Button.Root
			onclick={() => call('query', { columns: ['client', 'units'], limit: 3 })}
			class={button}
		>
			Read three rows
		</Button.Root>
	</div>

	<Grid
		{grid}
		aria-label="Orders"
		class="demo-grid"
		style="height: 260px"
		columns={[
			{ accessorKey: 'client', header: 'Client', sortable: true, width: '1fr', minWidth: 120 },
			{ accessorKey: 'country', header: 'Country', sortable: true, width: 120 },
			{ accessorKey: 'units', header: 'Units', sortable: true, align: 'right', width: 100 }
		]}
	/>
	<p role="status" class="font-mono text-xs break-all text-neutral-600 dark:text-neutral-400">
		{answer}
	</p>
</div>
