/**
 * The menus of the grid: `<Grid {menus}>`. A menu in each header, a menu for the cells, a column chooser,
 * and the order and the pins of the columns. A grid without this module does not load this file.
 */
import { mount, tick, unmount } from 'svelte';
import { createLongPress } from '../../primitives/long-press.js';
import type { ColumnDef, GridOptions, PluginHooks, PluginHost } from '../core.js';
import { adopt } from '../filter/styles.js';
import { arrangementOf } from '../columns/arrange.js';
import { cellParts, menuParts } from '../columns/menu-parts.js';
import { en, es, type GridMenuMessages } from './messages.js';
import { MenuPanels } from './state.svelte.js';
import { adoptMenu } from './styles.js';

export type { GridMenuMessages } from './messages.js';

/** The ids of the items that the grid gives. */
export type GridMenuItemId =
	| 'sort-ascending'
	| 'sort-descending'
	| 'sort-add'
	| 'sort-clear'
	| 'filter'
	| 'filter-clear'
	| 'builder'
	| 'group'
	| 'chart'
	| 'ungroup'
	| 'pin'
	| 'pin-left'
	| 'pin-right'
	| 'pin-none'
	| 'hide'
	| 'move-left'
	| 'move-right'
	| 'size'
	| 'size-all'
	| 'columns'
	| 'reset'
	| 'copy'
	| 'copy-headers'
	| 'paste'
	| 'edit'
	| 'expand-all'
	| 'collapse-all'
	| 'export'
	/** The items of the modules of renames, copies, calculated columns and ways to show values. */
	| 'rename'
	| 'duplicate'
	| 'remove-column'
	| 'calculated-add'
	| 'calculated-edit'
	| 'calculated-remove'
	| 'rename-group'
	| 'note'
	| 'show-as'
	| `show-as-${string}`
	| `export-${'xlsx' | 'csv' | 'pdf'}${'' | '-selected' | '-cells'}`
	| `export-${'selected' | 'cells'}`;

/** One item of a menu. Your items function adds, removes and replaces them. */
export type GridMenuItem = {
	/** An id of the grid, or your own. */
	id: GridMenuItemId | (string & {});
	label: string;
	onAction?: () => void;
	disabled?: boolean;
	/** With a value, the item has a check mark. */
	checked?: boolean;
	/** A submenu. */
	items?: GridMenuItem[];
	/** A line before the item. */
	separator?: boolean;
	/** A short text or symbol before the label. */
	icon?: string;
};

export type ColumnPins = Record<string, 'left' | 'right' | null>;

/** The menus of a grid. It is `grid.menus`. */
export type GridMenuApi<I extends string = string> = {
	/** Opens the menu of a column. */
	openColumn(column: I): void;
	openChooser(anchor?: HTMLElement): void;
	/** The ids of all the columns, in their order, also the hidden ones. */
	readonly order: I[];
	setOrder(order: readonly I[]): void;
	pin(column: I, side: 'left' | 'right' | null): void;
	/** Sets the order, the pins, the widths and the hidden columns as they were at the start. */
	reset(): void;
};

/** One column in the chooser. */
export type ChooserColumn = {
	id: string;
	name: string;
	part: 'left' | 'middle' | 'right';
	visible: boolean;
};
/** What the panels read from the module. */
export type MenuKit = ReturnType<typeof createMenus>['kit'];

function createMenus<T>(host: PluginHost<T>) {
	const o = () => host.options();
	const state = new MenuPanels();
	const arrangement = arrangementOf(host);
	const hiddenAtStart = [...(o().hiddenColumns ?? [])];
	let shown: ReturnType<typeof mount> | undefined;
	let layer: HTMLElement | undefined;
	let dead = false;
	const ac = new AbortController();

	const words = (): GridMenuMessages => ({
		...(o().locale?.toLowerCase().startsWith('es') ? es : en),
		...o().menuMessages
	});
	const columns = () => host.columns() as ColumnDef<T>[];
	const column = (id: string) => columns().find((c) => c.id === id);
	const nameOf = (c: ColumnDef<T>) => c.textValue ?? c.header ?? c.id;
	/** The columns that the user can move, hide and pin. */
	const own = (c: ColumnDef<T>) => c.kind !== 'selection';
	const sideOf = (c: ColumnDef<T>) => arrangement.sideOf(c as never);
	const ordered = (list: ColumnDef<T>[]) => arrangement.ordered(list);
	const hidden = () => new Set<string>(host.grid.hiddenColumns);

	/** Puts the columns in place again. */
	function relayout() {
		host.relay();
		state.version++;
	}
	function pin(id: string, side: 'left' | 'right' | null) {
		arrangement.setPins({ ...arrangement.pins, [id]: side });
		relayout();
	}
	function show(ids: string[], on: boolean) {
		const set = hidden();
		for (const id of ids) {
			const c = column(id);
			if (!c || !own(c)) continue;
			if (on) set.delete(id);
			else set.add(id);
		}
		// One column must stay.
		if (!columns().some((c) => own(c) && !set.has(c.id))) set.delete(ids[0]);
		host.grid.setHiddenColumns(set);
		state.version++;
	}
	function reset() {
		arrangement.reset();
		host.grid.setColumnWidths([]);
		o().onColumnWidthsChange?.(new Map());
		host.grid.setHiddenColumns(hiddenAtStart);
		relayout();
	}
	/** The columns of the chooser, as they show. */
	function layout(): ChooserColumn[] {
		const off = hidden();
		const list = ordered(columns())
			.filter(own)
			.map((c) => ({
				id: c.id,
				name: nameOf(c),
				part: (sideOf(c) ?? 'middle') as ChooserColumn['part'],
				visible: !off.has(c.id)
			}));
		return (['left', 'middle', 'right'] as const).flatMap((p) => list.filter((c) => c.part === p));
	}
	/** A move in the chooser. */
	function arrange(next: { id: string; part: ChooserColumn['part'] }[]) {
		const selection = columns()
			.filter((c) => !own(c))
			.map((c) => c.id);
		arrangement.setOrder([...selection, ...next.map((c) => c.id)]);
		const sides: ColumnPins = { ...arrangement.pins };
		for (const { id, part } of next) sides[id] = part === 'middle' ? null : part;
		arrangement.setPins(sides);
		relayout();
	}

	// ───── the items ─────
	type Item = GridMenuItem;
	const item = (id: GridMenuItemId, label: string, onAction: () => void, more?: Partial<Item>) =>
		({ id, label, onAction, ...more }) as Item;
	/** Puts a line before the first item of each group. */
	const join = (...groups: (Item | false | undefined)[][]) =>
		groups
			.map((g) => g.filter(Boolean) as Item[])
			.filter((g) => g.length)
			.flatMap((g, k) => (k ? [{ ...g[0], separator: true }, ...g.slice(1)] : g));

	/** A chart of the selected cells, in a grid with `charting`. */
	function chartItem(): Item | false {
		const api = host.grid.chart;
		const ranges = host.grid.ranges;
		if (!api || !ranges) return false;
		const selected = ranges.selected;
		const first = selected[0];
		if (
			!first ||
			(selected.length === 1 &&
				first.anchor.key === first.focus.key &&
				first.anchor.column === first.focus.column)
		)
			return false;
		// The new cells give the type, the categories and the series.
		const open = () => {
			const rest = { ...api.model };
			delete rest.type;
			delete rest.category;
			delete rest.series;
			delete rest.lines;
			api.open({ ...rest, source: 'range' });
		};
		return item('chart', words().chart, open);
	}

	/** The submenu of the files, in a grid with `exporting`. */
	function exportItem(): Item | false {
		const grid = host.grid,
			api = grid.exports,
			w = words();
		if (!api) return false;
		const files = (part: '' | 'selected' | 'cells') =>
			(
				[
					['xlsx', 'Excel'],
					['csv', 'CSV'],
					['pdf', 'PDF']
				] as const
			).map(([format, label]) =>
				item(
					part ? (`export-${format}-${part}` as const) : (`export-${format}` as const),
					label,
					() => {
						api[format](part ? { rows: part === 'cells' ? 'range' : 'selected' } : undefined).catch(
							(error) => console.error(error)
						);
					}
				)
			);
		const some = grid.selection.size > 0;
		// One focused cell is not a selection of cells.
		const cells = grid.ranges?.selected.some(
			({ anchor, focus }) => anchor.key !== focus.key || anchor.column !== focus.column
		);
		return {
			id: 'export',
			label: w.export,
			items: join(files(''), [
				some && { id: 'export-selected', label: w.exportSelected, items: files('selected') },
				cells && { id: 'export-cells', label: w.exportCells, items: files('cells') }
			])
		};
	}
	function headerItems(c: ColumnDef<T>): Item[] {
		const w = words(),
			grid = host.grid,
			id = c.id,
			sort = grid.sort,
			keys = grid.sorting?.descriptors ?? (sort ? [sort] : []),
			sorted = keys.find((k) => k.column === id),
			filters = grid.filtering,
			model = filters?.model,
			groups = o().grouping ? grid.expansion : undefined,
			grouped = groups?.groupBy.includes(id as never),
			side = sideOf(c),
			visible = columns().filter((x) => own(x) && !hidden().has(x.id)).length,
			field = c.accessor ? c.id : (c.accessorKey ?? c.id);
		const setSort = (direction: 'ascending' | 'descending') => () =>
			grid.sorting
				? grid.sorting.set([{ column: id, direction }])
				: grid.setSort({ column: id, direction } as never);
		return join(
			[
				c.sortable &&
					item('sort-ascending', w.sortAscending, setSort('ascending'), {
						disabled: keys.length === 1 && sorted?.direction === 'ascending'
					}),
				c.sortable &&
					item('sort-descending', w.sortDescending, setSort('descending'), {
						disabled: keys.length === 1 && sorted?.direction === 'descending'
					}),
				c.sortable &&
					!!grid.sorting &&
					!!keys.length &&
					!sorted &&
					item('sort-add', w.sortAdd, () => grid.sorting!.add(id, 'ascending')),
				!!sorted &&
					item('sort-clear', w.sortClear, () =>
						grid.sorting ? grid.sorting.remove(id) : grid.setSort(undefined)
					)
			],
			[
				filters?.filterable(id) && item('filter', w.filter, () => filters.open(id), { icon: '' }),
				!!model &&
					mentions(model, field) &&
					item('filter-clear', w.filterClear, () => filters!.clear(id)),
				!!filters && item('builder', w.builder, () => filters.openBuilder())
			],
			[
				!!groups &&
					c.kind !== 'selection' &&
					c.groupable !== false &&
					(grouped
						? item('ungroup', w.ungroup(nameOf(c)), () =>
								groups.setGroupBy(groups.groupBy.filter((g) => g !== id))
							)
						: groups.groupable.some((g) => g.id === id) &&
							item('group', w.groupBy(nameOf(c)), () =>
								groups.setGroupBy([...groups.groupBy, id as never])
							))
			],
			menuParts(host).flatMap((part) => part(c.id)),
			[
				own(c) && {
					id: 'pin',
					label: w.pin,
					items: (
						[
							['pin-left', w.pinLeft, 'left'],
							['pin-right', w.pinRight, 'right'],
							['pin-none', w.pinNone, null]
						] as const
					).map(([key, label, to]) => item(key, label, () => pin(id, to), { checked: side === to }))
				},
				// The way to move a column without a drag, such as with a finger or a switch.
				...(arrangement.movable && own(c) && !arrangement.locked(c as never)
					? (
							[
								['move-left', w.moveLeft, -1],
								['move-right', w.moveRight, 1]
							] as const
						).map(([key, label, to]) =>
							item(key, label, () => {
								const rtl = host.geometry.rtl;
								if (arrangement.step(id, false, rtl ? (to === 1 ? -1 : 1) : to)) relayout();
							})
						)
					: []),
				own(c) && item('hide', w.hide, () => show([id], false), { disabled: visible < 2 })
			],
			[
				c.width === undefined && item('size', w.size, () => grid.autoSizeColumn(id)),
				item('size-all', w.sizeAll, sizeAll),
				item('columns', w.columns, () => void openChooser()),
				item('reset', w.reset, reset)
			],
			[exportItem()]
		);
	}
	/**
	 * Sizes all the columns. The ones out of the view have no cells, so it measures the texts of their header
	 * and of a sample of the rows with the font of the cells. A column with its own content, which only the
	 * cells in the view can tell, takes the larger of both.
	 */
	function sizeAll() {
		const root = host.root,
			canvas = root.ownerDocument.createElement('canvas').getContext('2d')!;
		const styleOf = (selector: string) => {
			const e = root.querySelector(selector);
			if (!e) return { font: '', pad: 18 };
			const c = getComputedStyle(e);
			return {
				font: `${c.fontStyle} ${c.fontWeight} ${c.fontSize} ${c.fontFamily}`,
				pad: parseFloat(c.paddingLeft) + parseFloat(c.paddingRight) + 2
			};
		};
		const cell = styleOf('[data-grid-body] [data-column].hkg-c:not(.hkg-x)'),
			header = styleOf('[data-grid-header] [role=columnheader][data-column]');
		const list = columns().filter(
			(c) => own(c) && c.width === undefined && !hidden().has(c.id)
		) as (ColumnDef<T> & { min?: number })[];
		if (!list.length) return;
		const count = host.grid.count,
			// Fewer rows for many columns, so that the work stays short.
			sample = Math.min(count, Math.max(50, Math.min(500, Math.ceil(30_000 / list.length))));
		const rows: number[] = [];
		for (let k = 0; k < sample; k++) {
			const p = Math.floor((k * count) / sample);
			if (!host.grid.isSectionAt(p)) rows.push(host.at(p));
		}
		const widths = new Map<string, number>(host.grid.columnWidths);
		for (const c of list) {
			const texts = rows.map((i) => host.text(i, c));
			let longest = 0;
			for (const t of texts) if (t.length > longest) longest = t.length;
			canvas.font = header.font;
			// The sort sign and the button of the menu are next to the title.
			let width =
				canvas.measureText((c.header ?? c.id) + (c.sortable ? ' ▲' : '')).width + header.pad + 28;
			canvas.font = cell.font;
			// Only the long texts can be the widest one.
			for (const t of texts)
				if (t.length >= longest * 0.7)
					width = Math.max(width, canvas.measureText(t).width + cell.pad);
			// A cell in the view with its own content.
			for (const e of root.querySelectorAll<HTMLElement>(
				`[data-grid-body] [data-column="${CSS.escape(c.id)}"].hkg-x`
			)) {
				const before = e.style.cssText;
				e.style.cssText = `${before};width:max-content;contain:none`;
				width = Math.max(width, e.offsetWidth);
				e.style.cssText = before;
			}
			widths.set(
				c.id,
				Math.ceil(Math.min(c.maxWidth ?? Infinity, Math.max(c.minWidth ?? 60, width)))
			);
		}
		host.grid.setColumnWidths(widths);
		o().onColumnWidthsChange?.(widths as never);
		o().onColumnResizeEnd?.(widths as never);
	}

	async function write(text: string) {
		try {
			await navigator.clipboard.writeText(text);
		} catch {
			console.warn('[Grid]: The browser did not let the grid write to the clipboard.');
		}
	}
	/** Copies the selected cells, or the cell of the menu when it is not one of them. */
	function copy(cell: HTMLElement, c: ColumnDef<T>, headers: boolean) {
		const ranges = host.grid.ranges,
			hit = host.grid.locate(cell);
		if (ranges && hit?.part === 'cell') {
			if (cell.getAttribute('aria-selected') !== 'true') {
				const at = { key: hit.key, column: c.id };
				ranges.select([{ anchor: at, focus: at }]);
			}
			void write(ranges.copy({ header: headers }));
		} else {
			const value = cell.textContent ?? '';
			void write(headers ? `${nameOf(c)}\n${value}` : value);
		}
	}
	function cellItems(cell: HTMLElement, c: ColumnDef<T>): Item[] {
		const w = words(),
			grid = host.grid,
			hit = grid.locate(cell),
			row = hit?.part === 'cell' ? hit : undefined,
			groups = o().grouping || o().tree ? grid.expansion : undefined;
		return join(
			[
				!!row && own(c) && item('copy', w.copy, () => copy(cell, c, false)),
				!!row && own(c) && item('copy-headers', w.copyHeaders, () => copy(cell, c, true)),
				!!row &&
					!!grid.ranges &&
					!!grid.edit &&
					item('paste', w.paste, async () => {
						const text = await navigator.clipboard.readText().catch(() => '');
						if (!text) return;
						if (cell.getAttribute('aria-selected') !== 'true') {
							const at = { key: row.key, column: c.id };
							grid.ranges!.select([{ anchor: at, focus: at }]);
						}
						await grid.ranges!.paste(text);
					}),
				!!row &&
					!!grid.edit &&
					!!c.edit &&
					item('edit', w.edit, () => {
						// After the menu gives the focus back to the cell.
						requestAnimationFrame(() => grid.edit!.start(row.key, c.id));
					})
			],
			cellParts(host).flatMap((part) => part(cell)),
			[
				!!groups && item('expand-all', w.expandAll, () => groups.expandAll()),
				!!groups && item('collapse-all', w.collapseAll, () => groups.collapseAll())
			],
			[chartItem(), exportItem()]
		);
	}

	// ───── the panels ─────
	async function mountPanels() {
		const panels = (await import('./panels.svelte')).default;
		if (dead || shown) return;
		layer = host.root.ownerDocument.createElement('div');
		layer.setAttribute('data-grid-panels', '');
		host.root.parentElement!.append(layer);
		shown = mount(panels, { target: layer, props: { state, kit }, context: o().context });
	}
	/** The position of the view and the column of the cell that a menu belongs to. */
	let from: { header: boolean; p: number; column: string } | undefined;
	async function openMenu(cell: HTMLElement, point: { x: number; y: number } | null) {
		const c = column(cell.dataset.column ?? '');
		const header = cell.getAttribute('role') === 'columnheader';
		if (header && c?.menu === false) return false;
		// A cell that is of no column of the application, such as the name of a group.
		const added = c || header ? [] : cellParts(host).flatMap((part) => part(cell));
		if (!c && !added.length) return false;
		let items = !c ? added : header ? headerItems(c) : cellItems(cell, c);
		if (!c) {
			/* only the items of the modules */
		} else if (header) items = o().headerMenu?.(items, { id: c.id, column: c }) ?? items;
		else if (o().cellMenu) {
			const hit = host.grid.locate(cell);
			if (hit?.part === 'cell') items = o().cellMenu!(items, hit as never) ?? items;
		}
		if (!items.length) return false;
		const active = host.grid.active;
		from = {
			header,
			p: active.header ? -1 : active.row,
			column: c?.id ?? cell.dataset.column ?? ''
		};
		await mountPanels();
		if (dead) return false;
		state.open = {
			kind: 'menu',
			items,
			label: !c ? added[0].label : header ? words().menu(nameOf(c)) : nameOf(c),
			anchor: cell,
			point
		};
		return true;
	}
	async function openChooser(anchor?: HTMLElement) {
		await mountPanels();
		if (dead) return;
		state.open = {
			kind: 'columns',
			anchor: anchor ?? host.root.querySelector<HTMLElement>('[data-grid-header]') ?? host.root
		};
	}
	/** Closes a panel, and gives the focus back to the grid if no other part took it. */
	function close(which = state.open) {
		if (!which || state.open !== which) return;
		state.open = null;
		const was = from;
		void tick().then(() =>
			requestAnimationFrame(() => {
				const active = host.root.ownerDocument.activeElement;
				if (dead || state.open || !was) return;
				if (active && active !== host.root.ownerDocument.body && !layer?.contains(active)) return;
				host.grid.focus(was.p, was.column);
			})
		);
	}
	function run(it: GridMenuItem) {
		const which = state.open;
		// The menu closes first, so an item can open a panel or move the focus.
		close(which);
		queueMicrotask(() => it.onAction?.());
	}

	// ───── the events ─────
	const headers = () =>
		[...host.root.querySelectorAll<HTMLElement>('[data-grid-header] [role=columnheader]')].filter(
			(d) => d.closest('.hkg') === host.root
		);
	const CELLS = '[role=columnheader],[role=gridcell],[role=rowheader]';
	/** The cell of this grid under an event, when a menu can open there. */
	function cellOf(target: EventTarget | null) {
		const element = target as Element | null;
		// A text field has the menu of the browser.
		if (element?.closest?.('input,textarea,[contenteditable=true]')) return null;
		const cell = element?.closest?.<HTMLElement>(CELLS);
		if (!cell || cell.closest('.hkg') !== host.root) return null;
		// The row of a group as wide as the grid has no column, and it can have items of a module.
		return cell.dataset.column || cell.classList.contains('hkg-full') ? cell : null;
	}
	function contextMenu(event: MouseEvent) {
		// The event that the grid makes for the handlers of the application: the key opens the menu.
		if (event.defaultPrevented || (event as { hkgKeyed?: true }).hkgKeyed) return;
		const cell = cellOf(event.target);
		if (!cell) return;
		event.preventDefault();
		if (cell.getAttribute('role') !== 'columnheader') focusCell(cell);
		void openMenu(cell, { x: event.clientX, y: event.clientY });
	}
	/** The focus goes to the cell of the menu, and comes back to it. */
	function focusCell(cell: HTMLElement) {
		if (!cell.contains(cell.ownerDocument.activeElement)) cell.focus({ preventScroll: true });
	}
	let listening = false;
	function listen() {
		if (listening) return;
		listening = true;
		// On the parent, so a handler of the application on the cell runs first, and can stop the menu.
		const on = host.root.parentElement!,
			signal = ac.signal;
		on.addEventListener('contextmenu', contextMenu, { signal });
		const press = createLongPress({
			onLongPress: (point, event) => {
				const cell = cellOf(event.target);
				if (!cell) return;
				if (cell.getAttribute('role') !== 'columnheader') focusCell(cell);
				void openMenu(cell, point);
			}
		});
		on.addEventListener(
			'pointerdown',
			(event) => {
				// A header that the user can drag has its long press there: it opens the menu without a move.
				if (!(event.target as Element).closest('[data-grid-draggable]'))
					press.handlePointerDown(event);
			},
			{ signal }
		);
		on.addEventListener(
			'hkg-hold',
			(event) => {
				const cell = cellOf(event.target);
				if (cell) void openMenu(cell, (event as CustomEvent<{ x: number; y: number }>).detail);
			},
			{ signal }
		);
		signal.addEventListener('abort', () => press.destroy());
	}

	function head(cell: HTMLElement, c: ColumnDef<T>) {
		let b = cell.querySelector<HTMLButtonElement>(':scope>.hkg-mb');
		// A column of boxes or of row numbers is too narrow for a button, and has nothing to set there.
		if (!own(c) || c.fitRows || c.menu === false) return void b?.remove();
		if (!b) {
			b = cell.ownerDocument.createElement('button');
			b.type = 'button';
			b.className = 'hkg-mb';
			b.tabIndex = -1;
			b.textContent = '⋮';
			b.setAttribute('aria-haspopup', 'menu');
			cell.append(b);
		}
		b.setAttribute('aria-label', words().menu(nameOf(c)));
	}

	const api: GridMenuApi = {
		openColumn(id) {
			const find = () => headers().find((d) => d.dataset.column === id);
			const cell = find() ?? (host.grid.focus(-1, id), find());
			if (cell) void openMenu(cell, null);
		},
		openChooser: (anchor) => void openChooser(anchor),
		get order() {
			return ordered(columns()).map((c) => c.id);
		},
		setOrder(next) {
			arrangement.setOrder(next);
			relayout();
		},
		pin,
		reset,
		// Not in the type of the api: the side bar shows the chooser with it.
		...({ kit: () => kit } as object)
	};

	const kit = {
		words,
		locale: () => o().locale,
		layout,
		show,
		arrange,
		reset,
		run,
		close
	};

	const hooks: PluginHooks<T, { menus: GridMenuApi }> = {
		columns(list) {
			if (!arrangement.order && !arrangement.pins) return list;
			return arrangement.apply(list as never) as unknown as typeof list;
		},
		head,
		key(event, target, cell) {
			if (!cell) return false;
			const menu = event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey);
			const down =
				event.key === 'ArrowDown' && event.altKey && cell.getAttribute('role') === 'columnheader';
			if ((!menu && !down) || !cellOf(target)) return false;
			event.preventDefault();
			void openMenu(cell, null);
			return true;
		},
		click(event, cell) {
			const b = (event.target as Element).closest<HTMLElement>('.hkg-mb');
			if (!b || !cell.contains(b)) return false;
			event.preventDefault();
			// At the button. The cell is the trigger, so the focus comes back to it.
			const at = b.getBoundingClientRect();
			void openMenu(cell, {
				x: getComputedStyle(b).direction === 'rtl' ? at.right : at.left,
				y: at.bottom + 2
			});
			return true;
		},
		chrome() {
			adopt(host.root);
			adoptMenu(host.root);
			listen();
		},
		update(changed) {
			const next = changed as Partial<GridOptions<T>>;
			// The cells must move also when all columns have the same width.
			if (arrangement.update(next)) relayout();
			else state.version++;
			return undefined;
		},
		api: { menus: api },
		destroy() {
			dead = true;
			ac.abort();
			if (shown) void unmount(shown);
			layer?.remove();
		}
	};
	return { hooks, kit };
}

/** `true` when a node of a filter model names the field. */
function mentions(model: unknown, field: string): boolean {
	if (!model || typeof model !== 'object') return false;
	const node = model as { field?: string; and?: unknown[]; or?: unknown[]; not?: unknown };
	return (
		node.field === field ||
		!!(node.and ?? node.or)?.some((n) => mentions(n, field)) ||
		mentions(node.not, field)
	);
}

/** The module of menus for `<Grid {menus}>`. */
export const menus = <T>(host: PluginHost<T>): PluginHooks<T, { menus: GridMenuApi }> =>
	createMenus(host).hooks;
