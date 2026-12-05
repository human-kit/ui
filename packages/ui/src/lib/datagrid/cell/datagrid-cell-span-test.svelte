<script lang="ts">
	import { flushSync } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import { DataGrid } from '../index.js';

	// A board's table: columns mostly at their default width, a few wider, one the user resized,
	// the last one pinned to the right edge, and a window that draws only the cells near the
	// scroller with one filler for each run of columns it skips.
	const count = 40;

	const BLOCK = 4;
	const MARGIN = 200;
	const WIDE = new Set([2, 11, 25]);
	const columns = Array.from({ length: count }, (_, index) => ({
		id: `c${index}`,
		index,
		width: index === count - 1 ? 44 : WIDE.has(index) ? 240 : 160,
		last: index === count - 1
	}));
	const widths = new SvelteMap<string, number>([['c5', 260]]);
	const items = Array.from({ length: 12 }, (_, i) => ({ id: `r${i}` }));

	let blocks = $state(new Set<number>([0, 1, 2]));

	function onscroll(event: Event) {
		const scroller = event.currentTarget as HTMLElement;
		const box = scroller.getBoundingClientRect();
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a snapshot assigned whole, not mutated in place
		const next = new Set<number>();
		for (const head of scroller.querySelectorAll<HTMLElement>('[data-h]')) {
			const rect = head.getBoundingClientRect();
			if (rect.right < box.left - MARGIN || rect.left > box.right + MARGIN) continue;
			next.add(Math.floor(Number(head.dataset.index) / BLOCK));
		}
		flushSync(() => (blocks = next));
	}

	const segments = $derived.by(() => {
		const out: Array<{ gap: boolean; from: number; to: number }> = [];
		for (const column of columns) {
			const gap = !column.last && !blocks.has(Math.floor(column.index / BLOCK));
			const previous = out.at(-1);
			if (gap && previous?.gap) previous.to = column.index + 1;
			else out.push({ gap, from: column.index, to: column.index + 1 });
		}
		return out;
	});
</script>

<div data-scroller style="width: 700px; height: 300px; overflow: auto" {onscroll}>
	<DataGrid.Root aria-label="Board" columnWidths={widths}>
		<DataGrid.Header>
			<DataGrid.Row>
				{#each columns as column (column.id)}
					<DataGrid.Column
						id={column.id}
						defaultWidth={column.width}
						minWidth={column.last ? 44 : 110}
						textValue={column.id}
						pin={column.last ? 'right' : undefined}
					>
						<DataGrid.ColumnHeaderCell data-h={column.id} data-index={column.index}>
							{column.id}
							<DataGrid.ColumnResizer data-testid={`resizer-${column.id}`} style="width: 8px" />
						</DataGrid.ColumnHeaderCell>
					</DataGrid.Column>
				{/each}
			</DataGrid.Row>
		</DataGrid.Header>
		<DataGrid.Body {items} virtualizer={{ rowHeight: 32, overscan: 4 }}>
			{#snippet children(item)}
				<DataGrid.Row id={item.id} data-row>
					{#each segments as segment (segment.gap ? `gap${segment.from}` : segment.from)}
						{#if segment.gap}
							<DataGrid.Cell
								columnIndex={segment.from}
								span={segment.to - segment.from}
								data-filler={`${segment.from}:${segment.to - segment.from}`}
							/>
						{:else}
							<DataGrid.Cell columnIndex={segment.from} data-c={columns[segment.from].id}>
								{item.id}
							</DataGrid.Cell>
						{/if}
					{/each}
				</DataGrid.Row>
			{/snippet}
		</DataGrid.Body>
	</DataGrid.Root>
</div>
