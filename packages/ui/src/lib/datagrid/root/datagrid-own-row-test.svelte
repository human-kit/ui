<script lang="ts">
	import type { Snippet } from 'svelte';
	import { setDataGridRowContext, useDataGridContext } from '../public.js';

	/** A row that an application makes with the public context, without the later members of it. */
	let { id, children }: { id: string; children: Snippet } = $props();

	const table = useDataGridContext();
	const rowToken = table.createInstanceToken('row');
	const cells: string[] = [];
	let element = $state<HTMLDivElement>();

	setDataGridRowContext({
		rowToken,
		section: 'body',
		get rowId() {
			return id;
		},
		isDisabled: false,
		rowState: {
			get isSelected() {
				return table.isRowSelected(id);
			},
			isAriaDisabled: false,
			isSelectionDisabled: false,
			isActionable: false,
			isSelectionUnavailable: false
		},
		cellOrderEpoch: 0,
		registerCellToken: (token) => void (cells.includes(token) || cells.push(token)),
		unregisterCellToken: (token) => void cells.splice(cells.indexOf(token), 1),
		getCellIndex: (token) => cells.indexOf(token)
	});

	$effect(() => {
		table.registerRow({ token: rowToken, section: 'body', id, disabled: false, element });
		return () => table.unregisterRow(rowToken);
	});
	$effect(() => element && table.observeRowChildren(element, () => {}));

	const rowIndex = $derived.by(() => {
		void table.layoutEpoch;
		return table.getRowAriaIndex(rowToken);
	});
</script>

<div bind:this={element} role="row" aria-rowindex={rowIndex} data-testid="row-{id}">
	{@render children()}
</div>
