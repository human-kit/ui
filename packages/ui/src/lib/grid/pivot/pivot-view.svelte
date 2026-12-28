<script lang="ts">
	/**
	 * The pivot in the place of the plain grid: an inner grid with the generated columns, its messages and
	 * the list of the source rows of a cell.
	 */
	import { tick, untrack } from 'svelte';
	import * as Dialog from '../../dialog/index.parts.js';
	import * as Progress from '../../progress/index.parts.js';
	import type { CellCtx, ColumnDef, SortDescriptor } from '../core.js';
	import Grid from '../grid.svelte';
	import { gridFor } from '../handle.svelte.js';
	import { apiOf } from '../link.js';
	import { headerGroups } from '../header-groups/index.js';
	import { rowPinning } from '../pin-rows/index.js';
	import { tree } from '../tree/index.js';
	import type { PivotController } from './controller.svelte.js';
	import type { PivotDrill } from './index.js';
	import { ROWS, type PivotRow } from './view.js';

	let {
		controller,
		say,
		takeFocus
	}: {
		controller: PivotController;
		say: (message: string) => void;
		takeFocus: boolean;
	} = $props();

	// The types of `<Grid>` come from its items and columns. These are made at run time.
	/* eslint-disable @typescript-eslint/no-explicit-any */
	const AnyGrid = Grid as unknown as import('svelte').Component<any, any, 'grid'>;
	/* eslint-enable @typescript-eslint/no-explicit-any */

	const options = $derived(controller.options);
	const view = $derived(controller.view);
	const words = $derived(controller.words);
	const locale = $derived(options.locale);
	const name = $derived(options.label ? words.view(options.label) : words.pivot);
	const count = (n: number) => n.toLocaleString(locale);

	/** The options of the plain grid that the pivot keeps. */
	const PASSED = [
		'ranges',
		'menus',
		'exporting',
		'exportOptions',
		'printing',
		'tooltips',
		'cellTooltip',
		'menuMessages',
		'rowHeight',
		'fit',
		'class',
		'locale',
		'messages',
		'keyboardNavigation'
	] as const;
	const passed = $derived(
		Object.fromEntries(
			PASSED.map((key) => [key, (options as Record<string, unknown>)[key]]).filter(
				([, value]) => value !== undefined
			)
		)
	);

	/** The inner grid. The controller gets it, for `grid.pivot.grid`. */
	const inner = gridFor((): PivotRow[] => items);
	$effect(() => {
		controller.grid = apiOf<PivotRow>(inner);
	});

	const empty = $derived(!!view && !view.rows.length);
	const items = $derived.by(() => {
		if (!view || !controller.filtered.length) return [];
		return view.rows.length ? view.rows : view.total ? [view.total] : [];
	});
	const pinned = $derived(view?.total && !empty && items.length ? [view.total] : []);
	const nothing = $derived(!!view && !view.info.length && !view.rowNames.length);

	function sorted(next: SortDescriptor | undefined) {
		const { sort: _, ...model } = controller.model;
		controller.set(next ? { ...model, sort: next } : model);
	}

	// ───── the source rows of a cell ─────
	let drill: PivotDrill<unknown> | undefined = $state.raw();
	let open = $state(false);
	let from: HTMLElement | null = null;

	const canDrill = (column: string) =>
		options.pivotDrill !== false && !!view?.byId.has(column) && column !== ROWS;
	function show(row: PivotRow, column: string, cell: HTMLElement | null) {
		const found = controller.drill(row.node, column);
		if (!found || !found.rows.length) return false;
		if (typeof options.pivotDrill === 'function') options.pivotDrill(found);
		else {
			from = cell;
			drill = found;
			open = true;
		}
		return true;
	}
	const cellOf = (event: Event) => (event.target as HTMLElement).closest<HTMLElement>('.hkg-c');
	// Not each touch browser gives `dblclick` for two taps, so the taps are counted too.
	let tap: { row: string; column: string; time: number } | undefined;
	let tapped = -Infinity;
	const cellEvents = {
		onclick: ({ row, id }: CellCtx<PivotRow>, event: Event) => {
			if ((event as PointerEvent).pointerType !== 'touch' || !canDrill(id)) return;
			const last = tap;
			tap = { row: row.id, column: id, time: event.timeStamp };
			if (last?.row !== row.id || last.column !== id || event.timeStamp - last.time > 500) return;
			tap = undefined;
			tapped = event.timeStamp;
			show(row, id, cellOf(event));
		},
		ondblclick: ({ row, id }: CellCtx<PivotRow>, event: Event) => {
			// The two taps showed the rows already.
			if (event.timeStamp - tapped > 500 && canDrill(id)) show(row, id, cellOf(event));
		},
		onkeydown: ({ row, id }: CellCtx<PivotRow>, event: KeyboardEvent) => {
			if (event.key !== 'Enter' || event.altKey || event.ctrlKey || event.metaKey) return;
			if (!canDrill(id) || !show(row, id, cellOf(event))) return;
			event.preventDefault();
			event.stopPropagation();
		}
	};
	const cellMenu = $derived(
		options.menus
			? (menu: { id: string; label: string; onAction?: () => void }[], cell: CellCtx<PivotRow>) =>
					canDrill(cell.id)
						? [
								...menu,
								{
									id: 'pivot-source',
									label: words.drill,
									onAction: () => show(cell.row, cell.id, null)
								}
							]
						: menu
			: undefined
	);
	async function closed(next: boolean) {
		open = next;
		if (next) return;
		await tick();
		if (from?.isConnected) from.focus({ preventScroll: true });
		from = null;
	}
	/** The columns of the plain grid, only to read. */
	const drillColumns = $derived(
		controller.source
			.filter((c) => c.kind !== 'selection')
			.map(
				({
					edit: _e,
					editor: _r,
					aggregate: _a,
					aggregateCell: _c,
					tree: _t,
					rowSpan: _s,
					colSpan: _o,
					...column
				}: ColumnDef<unknown> & Record<string, unknown>) => ({
					...column,
					// The columns share the width of the dialog. On a narrow screen the grid scrolls, and
					// each one keeps the width that it has in the application, to read its values.
					width: '1fr' as const,
					minWidth: Math.max(
						112,
						typeof column.width === 'number' ? column.width : (column.minWidth ?? 0)
					)
				})
			)
	);

	// ───── the focus and the news ─────
	let focus = untrack(() => takeFocus);
	$effect(() => {
		const grid = controller.grid;
		if (!grid || !focus) return;
		focus = false;
		void tick().then(() =>
			grid.root.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true })
		);
	});
	let waited = false;
	$effect(() => {
		if (controller.busy) {
			waited = true;
			untrack(() => say(words.computing));
		} else if (waited && view) {
			waited = false;
			untrack(() => say(words.done(count(view.rowCount), count(view.columns.length - 1))));
		}
	});
</script>

{#snippet working()}
	<!-- The end of the work is not known: the bar has no value. -->
	<Progress.Root class="hkg-pv-progress" value={null}>
		<Progress.Label>{words.computing}</Progress.Label>
		<Progress.Track class="hkg-pv-track">
			<Progress.Indicator class="hkg-pv-bar" />
		</Progress.Track>
	</Progress.Root>
{/snippet}

<div
	class="hkg-pv-view"
	data-grid-pivot
	data-fit={options.fit ? '' : undefined}
	aria-busy={controller.busy || undefined}
>
	{#if controller.tooMany !== undefined}
		<p class="hkg-pv-message" role="alert">
			{words.tooMany(count(controller.tooMany), count(options.pivotColumnLimit ?? 1000))}
		</p>
	{:else if !view}
		<div class="hkg-pv-message">{@render working()}</div>
	{:else if nothing}
		<p class="hkg-pv-message">{words.noValues}</p>
	{:else}
		{#if controller.busy}
			<div class="hkg-pv-busy">{@render working()}</div>
		{/if}
		<AnyGrid
			{...passed}
			grid={inner}
			aria-label={name}
			columns={view.columns}
			getKey={(row: PivotRow) => row.id}
			getChildren={(row: PivotRow) => row.children}
			{tree}
			{headerGroups}
			{rowPinning}
			columnGroups={view.groups}
			collapsedColumnGroups={controller.model.collapsed ?? []}
			onCollapsedColumnGroupsChange={(collapsed: string[]) => controller.change({ collapsed })}
			pinnedBottomRows={pinned}
			manualSort
			sortDescriptor={controller.model.sort}
			onSortChange={sorted}
			expanded={controller.model.expanded ?? true}
			onExpandedChange={(expanded: unknown) => controller.change({ expanded } as never)}
			{cellEvents}
			{cellMenu}
			empty={words.noData}
		/>
	{/if}
</div>

<Dialog.Root {open} onOpenChange={closed}>
	<Dialog.Portal>
		<Dialog.Overlay class="hkg-pv-overlay" />
		<Dialog.Content class="hkg-pv-dialog">
			{#if drill}
				<div class="hkg-pv-dialog-head">
					<Dialog.Title class="hkg-pv-dialog-title">
						{words.drillTitle(
							[drill.rowPath.join(' / ') || words.grandTotal, drill.columnPath.join(' / ')]
								.filter(Boolean)
								.join(', ')
						)}
					</Dialog.Title>
					<Dialog.Close class="hkg-pv-close">{words.close}</Dialog.Close>
				</div>
				<Dialog.Description class="hkg-pv-dialog-text">
					{drill.label}: <strong>{drill.text || words.blank}</strong> ·
					{words.drillCount(count(drill.rows.length))}
				</Dialog.Description>
				<AnyGrid
					aria-label={words.source(options.label ?? words.pivot)}
					items={drill.rows}
					columns={drillColumns}
					{locale}
					fit
					style="max-height: min(60vh, 440px)"
				/>
			{/if}
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>

<style>
	/* A table to read, with a frame and a line under each row. */
	:global(:where(.hkg-pv-dialog [data-grid-root])) {
		border: 1px solid color-mix(in srgb, CanvasText 18%, transparent);
	}
	:global(:where(.hkg-pv-dialog .hkg-c)) {
		border-block-end: 1px solid color-mix(in srgb, CanvasText 10%, transparent);
	}
	:global(:where(.hkg-pv)) {
		min-height: 0;
	}
	:global(:where(.hkg-pv-view)) {
		position: relative;
		display: flex;
		flex-direction: column;
		height: 100%;
		min-height: 0;
		font-variant-numeric: tabular-nums;
	}
	:global(:where(.hkg-pv-view > [data-grid-root])) {
		flex: 1 1 0;
		min-height: 0;
	}
	:global(:where(.hkg-pv-view[data-fit])) {
		height: auto;
		max-height: inherit;
	}
	:global(:where(.hkg-pv-view[data-fit] > [data-grid-root])) {
		flex: none;
		max-height: inherit;
	}
	:global(:where(.hkg-pv-total)) {
		font-weight: 600;
		background-image: linear-gradient(
			color-mix(in srgb, currentColor 5%, transparent),
			color-mix(in srgb, currentColor 5%, transparent)
		);
	}
	:global(:where(.hkg-pv-view .hkg-r[aria-expanded] > .hkg-c)) {
		font-weight: 600;
	}
	:global(:where(.hkg-pv-message)) {
		margin: 0;
		padding: 24px 16px;
		text-align: center;
		text-wrap: balance;
	}
	:global(:where(.hkg-pv-busy)) {
		position: absolute;
		inset-inline-end: 8px;
		bottom: 8px;
		z-index: 5;
		padding: 8px 12px;
		border: 1px solid color-mix(in srgb, CanvasText 20%, transparent);
		border-radius: var(--hkg-radius, 8px);
		background: Canvas;
		color: CanvasText;
		box-shadow: 0 4px 12px rgb(0 0 0 / 0.15);
		font-size: 0.8125rem;
	}
	:global(:where(.hkg-pv-progress)) {
		display: inline-flex;
		flex-direction: column;
		gap: 6px;
		min-width: 200px;
	}
	:global(:where(.hkg-pv-track)) {
		display: block;
		height: 4px;
		overflow: hidden;
		border-radius: var(--hkg-radius, 999px);
		background: color-mix(in srgb, currentColor 14%, transparent);
	}
	:global(:where(.hkg-pv-bar)) {
		display: block;
		width: 40%;
		height: 100%;
		border-radius: var(--hkg-radius, 999px);
		background: var(--hkg-accent, Highlight);
		animation: hkg-pv-run 1s ease-in-out infinite alternate;
	}
	@keyframes -global-hkg-pv-run {
		from {
			translate: 0;
		}
		to {
			translate: 150%;
		}
	}
	@keyframes -global-hkg-pv-run-rtl {
		from {
			translate: 0;
		}
		to {
			translate: -150%;
		}
	}
	:global([dir='rtl'] :where(.hkg-pv-bar)) {
		animation-name: hkg-pv-run-rtl;
	}
	@media (prefers-reduced-motion: reduce) {
		:global(:where(.hkg-pv-bar)) {
			width: 100%;
			animation: none;
			opacity: 0.6;
		}
	}
	@media (forced-colors: active) {
		:global(:where(.hkg-pv-track)) {
			border: 1px solid CanvasText;
		}
	}
	:global(:where(.hkg-pv-overlay)) {
		position: fixed;
		inset: 0;
		background: rgb(0 0 0 / 0.45);
	}
	:global(:where(.hkg-pv-dialog)) {
		position: fixed;
		top: 50%;
		left: 50%;
		translate: -50% -50%;
		display: flex;
		flex-direction: column;
		gap: 8px;
		width: min(1200px, calc(100vw - 24px));
		max-height: calc(100vh - 24px);
		box-sizing: border-box;
		padding: 16px;
		border: 1px solid color-mix(in srgb, CanvasText 20%, transparent);
		border-radius: var(--hkg-radius, 12px);
		background: Canvas;
		color: CanvasText;
		box-shadow: 0 16px 48px rgb(0 0 0 / 0.3);
		font-size: 0.875rem;
	}
	:global(:where(.hkg-pv-dialog-head)) {
		display: flex;
		align-items: start;
		justify-content: space-between;
		gap: 12px;
	}
	:global(:where(.hkg-pv-dialog-title)) {
		margin: 0;
		font-size: 1rem;
		font-weight: 600;
	}
	:global(:where(.hkg-pv-dialog-text)) {
		margin: 0;
	}
	:global(:where(.hkg-pv-close)) {
		min-height: 32px;
		padding-inline: 12px;
		border: 1px solid color-mix(in srgb, CanvasText 25%, transparent);
		border-radius: var(--hkg-radius, 8px);
		background: none;
		color: inherit;
		font: inherit;
		cursor: pointer;
	}
	:global(:where(.hkg-pv-dialog :focus-visible, .hkg-pv-close:focus-visible)) {
		outline: 2px solid var(--hkg-accent, Highlight);
		outline-offset: -2px;
	}
	@media (pointer: coarse) {
		:global(:where(.hkg-pv-close)) {
			min-height: var(--hkg-touch, 44px);
		}
	}
</style>
