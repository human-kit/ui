<script lang="ts">
	import { Button, Dialog, TextArea } from '@human-kit/ui';
	import { chartFor, defineColumns, Grid, gridFor, type GridTool } from '@human-kit/ui/grid';
	import { gridTools } from '@human-kit/ui/grid/agent';
	import { charting } from '@human-kit/ui/grid/chart';
	import { applyEdits, editing } from '@human-kit/ui/grid/edit';
	import { exporting } from '@human-kit/ui/grid/export';
	import { filtering } from '@human-kit/ui/grid/filter';
	import { grouping } from '@human-kit/ui/grid/group';
	import { ranges } from '@human-kit/ui/grid/range';
	import { onMount } from 'svelte';
	import { categoryName, makeOrders, money, retotal, statusName, whole } from '../lib/data';
	import Section from '../lib/Section.svelte';
	import Sel from '../lib/Sel.svelte';
	import { narrow, createLog, rowHeight, t } from '../lib/ui.svelte';

	const log = createLog();
	let orders = $state.raw(makeOrders(120));
	const grid = gridFor(() => orders, { editing, filtering, grouping, ranges, charting, exporting });
	let chart = $state.raw(chartFor(() => orders, { category: 'country', series: ['total'] }));

	let columns = $derived(
		defineColumns(
			() => orders,
			[
				{
					accessorKey: 'id',
					header: t('Pedido', 'Order'),
					width: narrow.current ? 112 : 100,
					sortable: true
				},
				{
					accessorKey: 'customer',
					header: t('Cliente', 'Customer'),
					width: narrow.current ? 190 : 210,
					sortable: true,
					edit: true
				},
				{
					accessorKey: 'country',
					header: t('País', 'Country'),
					defaultWidth: 140,
					resizable: true,
					sortable: true
				},
				{
					accessorKey: 'category',
					header: t('Rubro', 'Category'),
					defaultWidth: 130,
					resizable: true,
					format: (value) => categoryName(value)
				},
				{
					accessorKey: 'units',
					header: t('Unidades', 'Units'),
					align: 'right',
					defaultWidth: 110,
					resizable: true,
					sortable: true,
					edit: { min: 1 },
					format: (value) => whole(value)
				},
				{
					accessorKey: 'total',
					header: 'Total',
					align: 'right',
					defaultWidth: 150,
					resizable: true,
					sortable: true,
					aggregate: 'sum',
					format: (value) => money(value)
				},
				{
					accessorKey: 'status',
					header: t('Estado', 'Status'),
					defaultWidth: 130,
					resizable: true,
					format: (value) => statusName(value)
				},
				{
					accessorKey: 'seller',
					header: t('Vende', 'Seller'),
					defaultWidth: 150,
					resizable: true,
					agent: false
				}
			]
		)
	);

	// The question to the person before a tool changes data or makes a file.
	let question = $state<{ text: string; answer: (yes: boolean) => void } | null>(null);
	const ask = (value: unknown) =>
		new Promise<boolean>((resolve) => {
			question = {
				text: JSON.stringify(value, null, 1).slice(0, 600),
				answer: (yes) => {
					question = null;
					resolve(yes);
				}
			};
		});

	const examples: Record<string, string> = {
		query: '{ "columns": ["customer", "total"], "limit": 3 }',
		aggregate: '{ "groupBy": "country", "metrics": [{ "op": "sum", "column": "total" }] }',
		sort: '{ "column": "total", "direction": "descending" }',
		filter: '{ "conditions": [{ "column": "country", "op": "equals", "value": "Chile" }] }',
		group_by: '{ "columns": ["country"] }',
		select_cells:
			'{ "ranges": [{ "from": { "key": 1001, "column": "units" }, "to": { "key": 1004, "column": "total" } }] }',
		edit: '{ "changes": [{ "key": 1001, "column": "units", "value": 7 }] }',
		reveal: '{ "key": 1090 }',
		chart: '{ "type": "pie", "category": "category", "series": ["total"] }',
		export: '{ "format": "csv" }',
		columns: '{ "hide": ["category"] }'
	};

	let tools = $state.raw<GridTool[]>([]);
	let name = $state('');
	let input = $state('{}');
	let result = $state('');
	let tool = $derived(tools.find((item) => item.name === name));

	const short = (full: string) => full.replace(/^orders_/, '');
	const pick = (next: string) => {
		name = next;
		input = examples[short(next)] ?? '{}';
		result = '';
	};

	onMount(() => {
		tools = gridTools(grid, {
			name: 'orders',
			description: 'The orders of the company',
			edit: { description: 'Change orders.', confirm: (changes) => ask(changes) },
			export: { description: 'Download the orders.', confirm: (file) => ask(file) }
		});
		pick(tools[0].name);
	});

	const run = async () => {
		if (!tool) return;
		log.add(`${tool.name} ${input}`);
		try {
			const out = await tool.execute(JSON.parse(input || '{}'));
			result = JSON.stringify(out, null, 2) ?? 'undefined';
		} catch (error) {
			result = String(error);
		}
	};
</script>

<Section id="agents" {log}>
	<div class="grid min-w-0 gap-4 min-[1100px]:grid-cols-[22rem_minmax(0,1fr)]">
		<form
			class="flex min-w-0 flex-col gap-2"
			onsubmit={(event) => {
				event.preventDefault();
				run();
			}}
		>
			<Sel
				label={t('Herramienta', 'Tool')}
				value={name}
				options={tools.map((item) => ({ id: item.name, name: item.name }))}
				onchange={pick}
			/>
			<p class="k-label m-0">
				{t('Descripción para el modelo (en inglés)', 'Description for the model')}
			</p>
			<p class="k-note m-0" lang="en">{tool?.description}</p>
			<label class="k-label" for="tool-input">{t('Entrada (JSON)', 'Input (JSON)')}</label>
			<TextArea
				id="tool-input"
				bind:value={input}
				rows={5}
				class="k-input w-full"
				dir="ltr"
				spellcheck="false"
			/>
			<div class="flex gap-1">
				<Button.Root type="submit" class="k-btn k-btn-primary">{t('Llamar', 'Call')}</Button.Root>
			</div>
			<p class="k-label m-0">{t('Respuesta', 'Result')}</p>
			{#if result}
				<pre class="k-code">{result}</pre>
			{:else}
				<p class="k-note m-0">
					{t('Todavía no llamaste a ninguna herramienta', 'No tool was called yet')}
				</p>
			{/if}
		</form>
		<div class="min-w-0 max-[899px]:order-first">
			<Grid
				{grid}
				{columns}
				aria-label={t('Pedidos', 'Orders')}
				class="demo-grid"
				style="height: min(33rem, 70dvh)"
				rowHeight={rowHeight()}
				selectionMode="multiple"
				bind:chart
				onEdit={(edits) => {
					orders = retotal(applyEdits(orders, edits), edits);
				}}
			/>
		</div>
	</div>
	{#if tool}
		<div>
			<p class="k-sheet-label mt-0 mb-1">{t('Esquema de la entrada', 'Schema of the input')}</p>
			<pre class="k-code">{JSON.stringify(tool.inputSchema, null, 2)}</pre>
		</div>
	{/if}

	<Dialog.Root open={question !== null} onOpenChange={(open) => !open && question?.answer(false)}>
		<Dialog.Portal>
			<Dialog.Overlay class="k-overlay" />
			<Dialog.Content class="k-dialog">
				<Dialog.Title class="m-0 mb-2 text-base font-semibold">
					{t('El agente pide permiso', 'The agent asks for your permission')}
				</Dialog.Title>
				<pre class="k-code">{question?.text}</pre>
				<div class="mt-4 flex justify-end gap-2">
					<Button.Root class="k-btn" onclick={() => question?.answer(false)}
						>{t('No', 'No')}</Button.Root
					>
					<Button.Root class="k-btn k-btn-primary" onclick={() => question?.answer(true)}>
						{t('Permitir', 'Allow')}
					</Button.Root>
				</div>
			</Dialog.Content>
		</Dialog.Portal>
	</Dialog.Root>
</Section>
