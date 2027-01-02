<script lang="ts">
	import type { Snippet } from 'svelte';
	import { setTableRowContext, useTableContext } from '../index.js';

	/** A row that an application makes with the public context, without the later members of it. */
	let { id, children }: { id: string; children: Snippet } = $props();

	const table = useTableContext();
	const rowToken = table.createInstanceToken('row');
	const cells: string[] = [];
	let element = $state<HTMLTableRowElement>();

	setTableRowContext({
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
			isActionable: false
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

<tr bind:this={element} aria-rowindex={rowIndex} data-testid="row-{id}">
	{@render children()}
</tr>
