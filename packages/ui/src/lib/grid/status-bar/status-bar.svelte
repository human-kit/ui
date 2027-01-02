<script lang="ts">
	/**
	 * A line of numbers about a grid: the rows, the filtered rows, the selected rows and the totals of the
	 * selected cells. Each one shows only when it says something.
	 */
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import type { GridRangeApi } from '../core.js';
	import { apiOf } from '../link.js';
	import { en, es, type GridStatusBarMessages } from './messages.js';

	let {
		grid,
		messages,
		start,
		end,
		class: className,
		...rest
	}: {
		/** The handle of the grid, from `gridFor`. */
		grid: {
			readonly mounted: boolean;
			readonly sourceLength: number;
			readonly visibleColumns?: unknown;
			readonly selection: ReadonlySet<unknown>;
			readonly filtering?: { readonly active: boolean; readonly count: number };
			readonly pagination?: { readonly total: number; readonly totalKnown: boolean };
			readonly ranges?: Pick<GridRangeApi, 'selected' | 'summary'>;
		};
		messages?: Partial<GridStatusBarMessages>;
		/** Content of the application before the numbers. */
		start?: Snippet;
		/** Content of the application after the numbers, at the end of the line. */
		end?: Snippet;
	} & Omit<HTMLAttributes<HTMLDivElement>, 'children'> = $props();

	const locale = $derived.by(() => {
		// The options of the grid are not reactive. The columns tell each new layout, also of a new language.
		void grid.visibleColumns;
		return grid.mounted ? apiOf(grid)?.options.locale : undefined;
	});
	const words = $derived({
		...((locale ?? '').toLowerCase().startsWith('es') ? es : en),
		...messages
	});
	const format = $derived(new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }));

	/** More than one cell: the totals of one cell are its own value. */
	const many = $derived.by(() => {
		const selected = grid.ranges?.selected ?? [];
		const first = selected[0];
		return (
			!!first &&
			(selected.length > 1 ||
				first.anchor.key !== first.focus.key ||
				first.anchor.column !== first.focus.column)
		);
	});
	type Entry = { id: string; label: string; value: string };
	const entries = $derived.by(() => {
		const list: Entry[] = [];
		const add = (id: keyof GridStatusBarMessages, value: number | null | undefined) => {
			if (value !== null && value !== undefined)
				list.push({ id, label: words[id], value: format.format(value) });
		};
		const pages = grid.pagination;
		// With rows from a server, the grid can have only one page of them.
		// Rows from a server have no number before a first load that works.
		const data = grid.mounted ? apiOf(grid)?.options.data : undefined;
		const unknown = !!data && 'retry' in data && 'total' in data && data.total === undefined;
		if (!pages) add('rows', unknown ? undefined : grid.sourceLength);
		else if (pages.totalKnown) add('rows', Math.max(pages.total, grid.sourceLength));
		if (grid.filtering?.active) add('filtered', grid.filtering.count);
		// The handle tells each change of the selection. Server rows count also the rows that did not load.
		const picked = grid.selection.size;
		const server = grid.mounted ? apiOf(grid)?.expansion?.selectedCount?.() : undefined;
		const selected = server === undefined ? picked : server;
		if (selected) add('selected', selected);
		const summary = many ? grid.ranges?.summary : undefined;
		if (summary) {
			add('count', summary.count);
			if (summary.numbers) {
				add('sum', summary.sum);
				add('average', summary.avg);
				add('min', summary.min);
				add('max', summary.max);
			}
		}
		return list;
	});
</script>

<div
	{...rest}
	class={['hkg-status', className]}
	role="group"
	aria-label={rest['aria-label'] ?? words.label}
	data-grid-status-bar
>
	{@render start?.()}
	<dl class="hkg-status-list">
		{#each entries as entry (entry.id)}
			<div class="hkg-status-item" data-stat={entry.id}>
				<dt>{entry.label}</dt>
				<dd>{entry.value}</dd>
			</div>
		{/each}
	</dl>
	{#if end}<div class="hkg-status-end">{@render end()}</div>{/if}
</div>

<style>
	/* One height, also while it has nothing to say: the page around it does not move. */
	:global(:where(.hkg-status)) {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 16px;
		box-sizing: border-box;
		min-height: 2.25rem;
		/* The text starts where the text of a cell starts, in a grid with a frame. */
		padding: 0.375rem calc(var(--hkg-pad, 8px) + 1px);
		font-size: 0.875rem;
		line-height: 1.4;
	}
	:global(:where(.hkg-status-list)) {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 16px;
		margin: 0;
	}
	:global(:where(.hkg-status-item)) {
		display: flex;
		gap: 5px;
	}
	:global(:where(.hkg-status-item dt)) {
		color: color-mix(in srgb, currentColor 65%, transparent);
	}
	:global(:where(.hkg-status-item dt)::after) {
		content: ':';
	}
	:global(:where(.hkg-status-item dd)) {
		margin: 0;
		font-weight: 500;
		font-variant-numeric: tabular-nums;
	}
	:global(:where(.hkg-status-end)) {
		margin-inline-start: auto;
	}
</style>
