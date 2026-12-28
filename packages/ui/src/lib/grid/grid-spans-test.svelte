<script lang="ts">
	import { editing, applyEdits } from './edit/index.js';
	import { exporting } from './export/index.js';
	import { ranges } from './range/index.js';
	import { Grid, gridFor } from './index.js';

	let lines = $state.raw([
		{ id: 1, note: 'long', qty: 1, price: 2, tall: true },
		{ id: 2, note: 'ok', qty: 3, price: 4, tall: false }
	]);
	const grid = gridFor(() => lines, { editing, ranges, exporting }, [
		{ accessorKey: 'note', header: 'Note', colSpan: (line) => (line.id === 1 ? 2 : 1) },
		{ accessorKey: 'qty', header: 'Qty', edit: true },
		{ accessorKey: 'price', header: 'Price', edit: true }
	]);

	export function read() {
		return {
			grid,
			get lines() {
				return lines;
			},
			swap() {
				lines = lines.map((line) => ({ ...line, tall: !line.tall }));
			}
		};
	}
	(globalThis as unknown as { spansTest: object }).spansTest = read();
</script>

<Grid
	{grid}
	aria-label="Lines"
	style="height: 200px"
	rowHeight={(line) => (line.tall ? 60 : undefined)}
	onEdit={(edits) => (lines = applyEdits(lines, edits))}
/>
