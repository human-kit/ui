<script lang="ts">
	import { Button, Switch } from '@human-kit/ui';
	import { defineColumns, Grid, gridFor } from '@human-kit/ui/grid';
	import { exporting } from '@human-kit/ui/grid/export';
	import { GridImport } from '@human-kit/ui/grid/import';

	const people = ['Ada Lovelace', 'Grace Hopper', 'Alan Turing', 'Barbara Liskov', 'Ken Thompson'];
	const cities = ['Córdoba', 'Santiago', 'Lima', 'Montevideo', 'São Paulo'];
	let contacts = $state.raw(
		Array.from({ length: 25 }, (_, i) => ({
			id: i + 1,
			name: people[i % 5],
			email: `${people[i % 5].split(' ')[0].toLowerCase()}${i + 1}@example.com`,
			city: cities[(i * 3) % 5],
			budget: 500 + ((i * 733) % 4000)
		}))
	);
	let selected = $state(false);
	let message = $state('');

	const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
	const columns = defineColumns(
		() => contacts,
		[
			{ id: 'select', kind: 'selection', width: 44 },
			{ accessorKey: 'name', header: 'Name', rowHeader: true, width: 150 },
			{ accessorKey: 'email', header: 'Email', width: '1fr', minWidth: 220 },
			{ accessorKey: 'city', header: 'City', width: 120 },
			{
				accessorKey: 'budget',
				header: 'Budget',
				align: 'right',
				width: 110,
				format: (budget) => money.format(budget)
			}
		]
	);
	const grid = gridFor(() => contacts, { exporting });

	const button =
		'inline-flex h-8 items-center border border-neutral-300 bg-white px-3 text-sm text-neutral-900 transition-colors duration-100 outline-none hover:bg-neutral-100 data-pressed:bg-neutral-200 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid pointer-coarse:h-10 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:data-[focus-visible=true]:outline-white';
</script>

<div class="flex w-full min-w-0 flex-col gap-3">
	<div class="flex flex-wrap items-center gap-2">
		<Button.Root
			onclick={() => grid.exports.xlsx({ rows: selected ? 'selected' : 'all' })}
			class={button}
		>
			Excel
		</Button.Root>
		<Button.Root
			onclick={() => grid.exports.csv({ rows: selected ? 'selected' : 'all' })}
			class={button}
		>
			CSV
		</Button.Root>
		<Button.Root
			onclick={() => grid.exports.pdf({ rows: selected ? 'selected' : 'all' })}
			class={button}
		>
			PDF
		</Button.Root>
		<div class="flex items-center gap-2 text-sm text-neutral-900 dark:text-white">
			<Switch.Root
				id="grid-export-selected"
				checked={selected}
				onCheckedChange={(next) => (selected = next)}
				class="touch-target group inline-flex h-4.5 w-7.5 shrink-0 cursor-pointer items-center border border-transparent bg-neutral-500 p-px transition-colors duration-100 outline-none data-[checked=true]:bg-neutral-900 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid dark:data-[checked=true]:bg-white dark:data-[focus-visible=true]:outline-white"
			>
				<Switch.Thumb
					class="block size-3.5 bg-white transition-transform duration-150 group-data-[checked=true]:translate-x-3 rtl:group-data-[checked=true]:-translate-x-3 motion-reduce:transition-none dark:bg-neutral-900"
				/>
			</Switch.Root>
			<label for="grid-export-selected" class="cursor-pointer select-none">Only selected</label>
		</div>
		<div class="ms-auto text-sm">
			<GridImport
				items={contacts}
				{columns}
				required={['name']}
				class={button}
				onImport={({ rows }) => {
					contacts = [
						...contacts,
						...rows.map((row, i) => ({
							id: contacts.length + i + 1,
							email: '',
							city: '',
							budget: 0,
							...row
						}))
					];
					message = `Contacts added: ${rows.length}.`;
				}}
			>
				Import
			</GridImport>
		</div>
	</div>

	<Grid
		{grid}
		{columns}
		aria-label="Contacts"
		class="demo-grid"
		style="height: 320px"
		selectionMode="multiple"
	/>
	<p role="status" class="text-sm text-neutral-600 dark:text-neutral-400">{message}</p>
</div>
