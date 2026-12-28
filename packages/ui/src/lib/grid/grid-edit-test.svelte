<script lang="ts">
	import { gridTools } from './agent.js';
	import { editing } from './edit/index.js';
	import { gridFor, Grid, type Edit, type EditMode } from './index.js';

	type Order = {
		id: number;
		client: string;
		total: number;
		due: Date | null;
		paid: boolean;
		status: 'open' | 'paid';
		note: string;
		tags: string[];
	};
	let {
		log,
		mode = 'cell',
		locale,
		dir,
		save,
		action = false,
		count = 3,
		slow,
		locked = [],
		navigation,
		sections = false,
		confirm = () => true
	}: {
		log: { edits: Edit<Order>[][]; actions: number[]; staged: number[] };
		mode?: EditMode;
		locale?: string;
		dir?: 'rtl';
		/** With it, `onEdit` returns its promise, and the items change when it resolves. */
		save?: () => Promise<void>;
		action?: boolean;
		count?: number;
		/** A check of `total` that the test ends. */
		slow?: (value: number) => Promise<string | true>;
		locked?: number[];
		navigation?: 'row';
		/** The row 2 is a section row. */
		sections?: boolean;
		confirm?: () => boolean;
	} = $props();

	const names = ['Ada', 'Grace', 'Alan'];
	const make = (n: number): Order[] =>
		Array.from({ length: n }, (_, i) => ({
			id: i + 1,
			client: n > 3 ? `Client ${i + 1}` : names[i],
			total: (i + 1) * 10,
			due: new Date(2026, 0, i + 1),
			paid: false,
			status: 'open',
			note: 'First line',
			tags: ['a']
		}));
	// svelte-ignore state_referenced_locally
	let items = $state.raw(make(count));
	const grid = gridFor(() => items, { editing });
	let gone = $state(false);

	const apply = (edits: Edit<Order>[]) => {
		items = items.map((order) => {
			const edit = edits.find((e) => e.key === order.id);
			return edit ? { ...order, ...edit.changes } : order;
		});
	};
	function onEdit(edits: Edit<Order>[]) {
		log.edits.push(edits);
		if (!save) return apply(edits);
		return save().then(() => apply(edits));
	}
	Object.assign(globalThis, {
		edited: () => ({
			grid,
			items,
			remove: (id: number) => (items = items.filter((o) => o.id !== id)),
			drop: () => (gone = true),
			tools: () =>
				gridTools(grid, {
					name: 'orders',
					edit: { description: 'Change an order.', confirm }
				})
		})
	});
</script>

<button>Elsewhere</button>
<output data-testid="state"
	>{grid.edit.canUndo}
	{grid.edit.canRedo}
	{grid.edit.changes.length}</output
>
{#if !gone}
	<div {dir}>
		<Grid
			{grid}
			aria-label="Orders"
			style="width:900px;height:240px"
			{locale}
			{onEdit}
			disabledKeys={locked}
			keyboardNavigation={navigation}
			isSection={sections ? (order) => order.id === 2 : undefined}
			editMode={mode}
			onStage={(edits) => log.staged.push(edits.length)}
			onRowAction={action ? (key) => log.actions.push(Number(key)) : undefined}
			columns={[
				{
					accessorKey: 'client',
					header: 'Client',
					width: 140,
					edit: { required: true, when: (order) => order.id !== 3 }
				},
				{
					accessorKey: 'total',
					header: 'Total',
					width: 90,
					sortable: true,
					edit: { min: 0, validate: (total) => slow?.(total) ?? true }
				},
				{ accessorKey: 'due', header: 'Due', width: 140, edit: true },
				{ accessorKey: 'paid', header: 'Paid', width: 70, edit: true },
				{
					accessorKey: 'status',
					header: 'Status',
					width: 90,
					edit: { options: ['open', { value: 'paid', label: 'Paid' }] }
				},
				{ accessorKey: 'note', header: 'Note', width: 140, edit: { multiline: true } },
				{
					accessorKey: 'tags',
					header: 'Tags',
					width: 140,
					format: (tags) => tags.join(' '),
					edit: { type: 'custom' }
				},
				{ id: 'vat', header: 'Tax', width: 80, accessor: (order) => order.total / 5 }
			]}
		>
			{#snippet edit_tags({ value, set, commit, row })}
				<input
					aria-label="Tags of {row.client}"
					value={value.join(' ')}
					oninput={(e) => set(e.currentTarget.value.split(' '))}
				/>
				<button type="button" onclick={commit}>OK</button>
			{/snippet}
		</Grid>
	</div>
{/if}
