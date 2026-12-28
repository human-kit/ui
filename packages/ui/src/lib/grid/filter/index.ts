/**
 * Filters in the grid: `<Grid {filtering} bind:filter>`. The model is a `FilterModel` of the data engine, so
 * JSON can hold it and a server can read it. A grid without this module does not load this file.
 */
import { mount, tick, unmount } from 'svelte';
import type { ColumnDef, GridOptions, PluginHooks, PluginHost } from '../core.js';
import type { FilterModel } from '../data/filter.js';
import { createFilter } from '../data/filter.js';
import { folder, isBlank } from '../data/values.js';
import { columnPart, fieldsOf, prune, quickNumber, typeOfValue } from './model.js';
import { sortSliced } from './sort-sliced.js';
import { withColumn, type FilterNode, type FilterType } from './model.js';
import { en, es, type GridFilterMessages } from './messages.js';
import { adopt, FUNNEL } from './styles.js';
import { PanelState } from './state.svelte.js';

export type { GridFilterMessages } from './messages.js';
export type { FilterModel } from '../data/filter.js';
export type { FilterCtx, FilterPart } from '../types.js';
export { createFilter, parseFilter, defineFilter } from '../data/filter.js';

/** The ids of `I` that are of columns that the user makes. */
type UserId<I extends string> = Extract<I, `calc:${string}` | `${string}~${number}`>;

/** The filters of a grid. It is `grid.filtering`. */
export type GridFilterApi<T = unknown, I extends string = string> = {
	/** The model, without the conditions that are not complete. */
	readonly model: FilterModel<T, UserId<I>> | undefined;
	/** The number of items that pass. */
	readonly count: number;
	/** `true` when a filter removes rows. */
	readonly active: boolean;
	/** The text of the quick filter. */
	readonly quick: string;
	/** Filters by a text in all the columns, and tells `onQuickFilterChange`. */
	search(text: string): void;
	set(model: FilterModel<T, UserId<I>> | undefined): void;
	/** Removes the filter of one column, or all filters. */
	clear(column?: I): void;
	/** Opens the filter of a column. */
	open(column: I, anchor?: HTMLElement): void;
	openBuilder(anchor?: HTMLElement): void;
	/** Filters again, after a change that the grid cannot know, such as state that `externalFilter` reads. */
	refresh(): void;
	/** `true` for a column that this module can filter. */
	filterable(column: I): boolean;
};

/** One value of the list of values of a column. */
export type FilterValue = {
	/** What the model holds for it. */
	values: unknown[];
	/** The text of the cell. */
	label: string;
	/** For a date: `yyyy-mm-dd`. */
	day?: string;
	count: number;
	/** The way to the value in a tree. */
	path?: readonly string[];
};

/** The values of the list of one column. */
export type ValueList = { list: FilterValue[]; blanks: number };

/** What the panels read from the module. */
export type FilterKit = ReturnType<typeof createFiltering>['kit'];

type PathOf = (value: unknown) => readonly string[];

/** The time that one slice of the work can take before the page gets the thread again. */
const SLICE = 12;
/** With more rows than this, the list of values comes in slices. */
const SLOW = 20_000;
const PASS = 1,
	FAIL = 2;

function createFiltering<T>(host: PluginHost<T>) {
	const o = () => host.options();
	const state = new PanelState();
	let model: FilterNode | undefined = prune(o().filter);
	let quick = o().quickFilter ?? '';
	let predicate: ((row: never) => boolean) | null = null;
	let needles: string[] = [];
	let filtered = new Set<string>();
	/** The results of the items: 0 is not read yet. */
	let cache = new Uint8Array(0);
	/** The displayed texts of each row, for the quick filter. */
	let texts: (string | undefined)[] = [];
	let total = 0;
	let job = 0;
	let dead = false;
	let shown: ReturnType<typeof mount> | undefined;
	let layer: HTMLElement | undefined;
	const fold = folder();

	const words = (): GridFilterMessages => {
		const own = o().filterMessages,
			base = o().locale?.toLowerCase().startsWith('es') ? es : en;
		return own ? { ...base, ...own, operators: { ...base.operators, ...own.operators } } : base;
	};
	const columns = () => host.columns() as ColumnDef<T>[];
	const fieldName = (c: ColumnDef<T>) => (c.accessor ? c.id : (c.accessorKey ?? c.id));
	const nameOf = (c: ColumnDef<T>) => c.textValue ?? c.header ?? c.id;
	const column = (id: string) => columns().find((c) => c.id === id);
	const computed = () =>
		columns()
			.filter((c) => c.accessor)
			.map((c) => ({ id: c.id, accessor: c.accessor! }));
	const compile = (node: FilterNode | undefined) => {
		if (!node) return null;
		try {
			return createFilter([], node as never, { computed: computed() as never }) as (
				row: never
			) => boolean;
		} catch (error) {
			console.warn('[Grid]: The filter is not valid.', error);
			return null;
		}
	};
	const filterable = (c: ColumnDef<T>) => {
		if (c.kind === 'selection' || c.filter === false) return false;
		if (c.filter || c.accessor || c.accessorKey || c.filterCell) return true;
		const row = host.source().row(0);
		return !!row && typeof row === 'object' && c.id in row;
	};
	/** A column without a type gets it from its first value that is not empty. */
	const types = new Map<string, FilterType>();
	function typeOf(c: ColumnDef<T>): FilterType {
		const given = typeof c.filter === 'object' ? c.filter.type : c.filter;
		if (c.filterCell) return 'custom';
		if (typeof given === 'string') return given;
		let type = types.get(c.id);
		if (type) return type;
		const src = host.source();
		for (let i = 0; i < Math.min(src.length, 1000); i++) {
			if (src.row(i) === undefined || o().isSection?.(src.row(i)!)) continue;
			const v = host.ownValue(i, c);
			if (isBlank(v)) continue;
			types.set(c.id, (type = typeOfValue(v)));
			return type;
		}
		return 'text';
	}

	// ───── the test ─────
	const external = () => o().externalFilter;
	const active = () => !!(predicate || needles.length || external());
	const searchable = () => columns().filter((c) => c.kind !== 'selection');
	function matches(i: number) {
		let text = texts[i];
		if (text === undefined)
			texts[i] = text = searchable()
				.map((c) => fold(host.text(i, c)))
				.join('\u0001');
		for (const word of needles) if (!text.includes(word)) return false;
		return true;
	}
	function check(row: T, i: number) {
		return (
			(!predicate || predicate(row as never)) &&
			(!external() || external()!(row)) &&
			(!needles.length || matches(i))
		);
	}
	function pass(i: number): boolean {
		let found = cache[i];
		if (!found) {
			const src = host.source(),
				row = src.row(i);
			if (row === undefined) return false;
			const section = o().isSection;
			let ok = false;
			// A section row stays while one of its rows passes.
			if (section?.(row)) {
				for (let j = i + 1; j < src.length && !ok; j++) {
					const next = src.row(j);
					if (next !== undefined && section(next)) break;
					ok = pass(j);
				}
			} else ok = check(row, i);
			cache[i] = found = ok ? PASS : FAIL;
		}
		return found === PASS;
	}
	/** Makes the test from the model, the quick text and the external test. */
	function build() {
		predicate = compile(model);
		needles = fold(quick).split(/\s+/).filter(Boolean);
		filtered = fieldsOf(model);
		cache = new Uint8Array(host.source()?.length ?? 0);
	}
	function count() {
		const src = host.source(),
			section = o().isSection;
		let n = 0;
		for (let i = 0; i < src.length; i++) if (cache[i] === PASS && !section?.(src.row(i)!)) n++;
		return n;
	}

	/** Filters again. A long pass gives the page its thread between two slices, and a new change stops it. */
	async function apply() {
		const mine = ++job;
		build();
		const work = active() && !o().manualFilter;
		if (work) {
			let start = performance.now();
			for (let i = 0; i < cache.length; i++) {
				pass(i);
				if ((i & 127) === 127 && performance.now() - start > SLICE) {
					host.root.setAttribute('aria-busy', 'true');
					await new Promise((done) => setTimeout(done));
					if (mine !== job || dead) return;
					start = performance.now();
				}
			}
		}
		host.root.removeAttribute('aria-busy');
		const before = host.grid.active;
		host.reorder();
		total = work ? count() : host.grid.count;
		const kept = !before.header && host.grid.indexOfKey(before.key) >= 0;
		if (kept) host.grid.scrollToRow(before.key);
		else if (host.grid.count) host.grid.scrollToIndex(0);
		if (!o().manualFilter)
			host.grid.announce(
				total ? words().results(total, total.toLocaleString(o().locale)) : words().noResults
			);
		state.version++;
	}

	// ───── the changes ─────
	function set(next: FilterNode | undefined) {
		const pruned = prune(next);
		if (same(pruned, model)) return;
		model = pruned;
		o().onFilterChange?.(pruned as never);
		void apply();
	}
	function clear(id?: string) {
		if (id !== undefined) {
			const c = column(id);
			return set(withColumn(model, c ? fieldName(c) : id, undefined));
		}
		const had = quick;
		quick = '';
		if (had) o().onQuickFilterChange?.('');
		if (model) {
			model = undefined;
			o().onFilterChange?.(undefined);
		} else if (!had) return;
		void apply();
	}

	// ───── the panels ─────
	/** The panels load the first time that one opens. */
	async function show(kind: 'column' | 'builder', id: string | undefined, anchor: HTMLElement) {
		const panels = (await import('./panels.svelte')).default;
		if (dead) return;
		if (!shown) {
			layer = host.root.ownerDocument.createElement('div');
			layer.setAttribute('data-grid-panels', '');
			host.root.parentElement!.append(layer);
			shown = mount(panels, { target: layer, props: { state, kit }, context: o().context });
		}
		state.open = { kind, id, anchor };
	}
	const headerOf = (id: string) => {
		const find = () =>
			[...host.root.querySelectorAll<HTMLElement>('[data-grid-header] [role=columnheader]')].find(
				(d) => d.dataset.column === id && d.closest('.hkg') === host.root
			);
		// A column out of the view mounts when it gets the focus.
		return find() ?? (host.grid.focus(-1, id), find());
	};
	function open(id: string, anchor?: HTMLElement) {
		const c = column(id);
		if (!c || !filterable(c)) return;
		const from = anchor ?? headerOf(id);
		if (from) void show('column', id, from);
	}
	/** Closes the panel. The focus goes back to the header of the column, or to what opened the panel. */
	function close(refocus = true) {
		const was = state.open;
		if (!was) return;
		state.open = null;
		if (!refocus) return;
		// After the panel is gone: it holds the focus until then.
		void tick().then(() => {
			if (dead || state.open) return;
			if (was.id !== undefined && host.root.contains(was.anchor)) host.grid.focus(-1, was.id);
			else was.anchor.focus({ preventScroll: true });
		});
	}

	// ───── the header ─────
	const display = () => o().filterDisplay ?? 'menu';
	const inRow = () => display() !== 'menu';
	function button(cell: HTMLElement, cls: string) {
		let b = cell.querySelector<HTMLButtonElement>(':scope>.' + cls);
		if (!b) {
			b = cell.ownerDocument.createElement('button');
			b.type = 'button';
			b.className = cls;
			b.tabIndex = -1;
			cell.append(b);
		}
		return b;
	}
	/** The field of the filter row of one header cell. */
	function field(cell: HTMLElement, c: ColumnDef<T>) {
		const type = typeOf(c),
			name = nameOf(c),
			part = columnPart(model, fieldName(c));
		// Not a native date field: it writes dates in the format of the browser, not of the grid. A button
		// opens the panel, and its date picker has the locale of the grid.
		const typed = type === 'text' || type === 'number' || type === 'bigint';
		let e = cell.querySelector<HTMLElement>(':scope>.hkg-fr');
		if (e && (e.dataset.column !== c.id || e.dataset.type !== type)) {
			e.remove();
			e = null;
		}
		if (!e) {
			e = cell.ownerDocument.createElement(typed ? 'input' : 'button');
			e.className = 'hkg-fr';
			e.dataset.column = c.id;
			e.dataset.type = type;
			e.setAttribute('data-grid-keep', '');
			e.tabIndex = -1;
			if (typed) {
				const input = e as HTMLInputElement;
				input.type = 'text';
				input.inputMode = type === 'number' || type === 'bigint' ? 'decimal' : 'text';
				input.autocomplete = 'off';
				input.addEventListener('input', () => typedIn(input));
			} else (e as HTMLButtonElement).type = 'button';
			cell.append(e);
		}
		e.setAttribute('aria-label', words().filterOf(name));
		if (typed) {
			const input = e as HTMLInputElement;
			// The user keeps what they type. A change from a different place shows.
			if (cell.ownerDocument.activeElement !== input) input.value = shownText(part, type);
		} else {
			const values = part?.value;
			e.textContent = !part
				? words().any
				: Array.isArray(values) && part.op === 'in'
					? words().selected(values.length, values.length.toLocaleString(o().locale))
					: type === 'boolean' && part.op === '='
						? words()[values ? 'yes' : 'no']
						: (type === 'date' && part.op === '=' && dayText(values)) || words().filtered;
		}
	}
	/** A day of a filter as the grid writes dates. Empty for a value that is not a day. */
	function dayText(value: unknown) {
		const day = typeof value === 'string' ? new Date(value.slice(0, 10)) : new Date(NaN);
		return Number.isNaN(+day) ? '' : day.toLocaleDateString(o().locale, { timeZone: 'UTC' });
	}
	/** The text of the filter row for the filter of the column. */
	function shownText(part: FilterNode | undefined, type: FilterType): string {
		if (!part) return '';
		const v = part.value;
		if (type === 'text') return part.op === 'contains' ? String(v) : '';
		if (part.op === 'between') return (v as unknown[]).join('..');
		if (part.op === '=') return String(v);
		return part.value === undefined || Array.isArray(v) ? '' : `${part.op}${v}`;
	}
	const waits = new Map<string, ReturnType<typeof setTimeout>>();
	function typedIn(input: HTMLInputElement, now = false) {
		const id = input.dataset.column!,
			type = input.dataset.type as FilterType,
			c = column(id);
		if (!c) return;
		clearTimeout(waits.get(id));
		const run = () => {
			const text = input.value,
				name = fieldName(c);
			let part: { op: string; value: unknown } | undefined;
			if (!text.trim()) part = undefined;
			else if (type === 'text') part = { op: 'contains', value: text };
			else part = quickNumber(text, type === 'bigint');
			// A text such as `>` is not complete yet: the filter stays.
			if (text.trim() && !part) return;
			set(withColumn(model, name, part && { field: name, ...part }));
		};
		if (now) run();
		else waits.set(id, setTimeout(run, o().filterDebounce ?? 200));
	}
	function head(cell: HTMLElement, c: ColumnDef<T>) {
		const can = filterable(c),
			on = can && filtered.has(fieldName(c));
		cell.toggleAttribute('data-filtered', on);
		cell.toggleAttribute('data-filter-row', inRow());
		let sign = cell.querySelector(':scope>.hkg-fs');
		if (on && !sign) {
			sign = cell.ownerDocument.createElement('span');
			sign.className = 'hkg-fs hkg-sr';
			cell.append(sign);
		}
		if (sign) sign.textContent = on ? ` (${words().filtered})` : '';
		// With the menus, their button opens the filter, and this one only shows on a filtered column.
		if (can && display() !== 'row' && (on || !o().menus)) {
			const b = button(cell, 'hkg-fb');
			b.innerHTML = FUNNEL;
			b.setAttribute(
				'aria-label',
				on ? `${words().filter(nameOf(c))}, ${words().filtered}` : words().filter(nameOf(c))
			);
			b.setAttribute('aria-haspopup', 'dialog');
		} else cell.querySelector(':scope>.hkg-fb')?.remove();
		if (can && inRow()) field(cell, c);
		else cell.querySelector(':scope>.hkg-fr')?.remove();
	}

	/** The next field of the filter row, in the order of the columns. */
	function move(from: string, step: 1 | -1): boolean {
		const list = (host.geometry.columns as unknown as ColumnDef<T>[]).filter(filterable);
		const next = list[list.findIndex((c) => c.id === from) + step];
		if (!next) return false;
		const e = headerOf(next.id);
		host.grid.focus(-1, next.id);
		e?.querySelector<HTMLElement>(':scope>.hkg-fr')?.focus();
		return true;
	}
	function key(e: KeyboardEvent, target: HTMLElement, cell: HTMLElement | null): boolean {
		if (!cell || cell.getAttribute('role') !== 'columnheader') return false;
		const id = cell.dataset.column!;
		if (target.classList.contains('hkg-fr')) {
			const input = target as HTMLInputElement;
			const typed = input.tagName === 'INPUT';
			if (e.key === 'Escape') {
				e.preventDefault();
				if (typed && input.value) {
					input.value = '';
					typedIn(input, true);
				} else host.grid.focus(-1, id);
			} else if (e.key === 'Enter' && typed) {
				e.preventDefault();
				typedIn(input, true);
			} else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
				e.preventDefault();
				if (typed) typedIn(input, true);
				host.grid.focus(e.key === 'ArrowDown' ? 0 : -1, id);
			} else if (e.key === 'Tab' && move(id, e.shiftKey ? -1 : 1)) e.preventDefault();
			return true;
		}
		if (e.key === 'F2') {
			const own = cell.querySelector<HTMLElement>(':scope>.hkg-fr');
			if (!own) return false;
			e.preventDefault();
			own.focus();
			return true;
		}
		if (e.key === 'ArrowDown' && e.altKey && !o().menus) {
			e.preventDefault();
			open(id, cell.querySelector<HTMLElement>(':scope>.hkg-fb') ?? cell);
			return true;
		}
		return false;
	}

	/** The values of a column among the rows that the other filters keep. It stops now and then. */
	function* collect(id: string): Generator<undefined, ValueList> {
		const c = column(id)!,
			name = fieldName(c),
			rest = compile(prune(withColumn(model, name, undefined))),
			date = typeOf(c) === 'date',
			src = host.source(),
			section = o().isSection,
			also = external(),
			path = typeof c.filter === 'object' ? (c.filter.path as PathOf | undefined) : undefined,
			found = new Map<unknown, FilterValue & { sort: unknown }>();
		let blanks = 0;
		for (let i = 0; i < src.length; i++) {
			if ((i & 511) === 511) yield;
			const row = src.row(i);
			if (row === undefined || section?.(row)) continue;
			if ((rest && !rest(row as never)) || (also && !also(row))) continue;
			if (needles.length && !matches(i)) continue;
			const v = host.ownValue(i, c);
			if (isBlank(v)) {
				blanks++;
				continue;
			}
			let day: string | undefined, keyed: unknown;
			if (v instanceof Date)
				day = keyed = `${v.getFullYear()}-${two(v.getMonth() + 1)}-${two(v.getDate())}`;
			else {
				keyed = v;
				if (date && typeof v === 'string') day = v.slice(0, 10);
			}
			const group = day ?? keyed;
			let entry = found.get(group);
			if (!entry) {
				entry = { values: [], label: day ?? host.text(i, c), day, count: 0, sort: group };
				if (path) entry.path = path(v);
				found.set(group, entry);
			}
			const held = typeof keyed === 'bigint' ? String(keyed) : keyed;
			if (!entry.values.includes(held)) entry.values.push(held);
			entry.count++;
		}
		const order = new Intl.Collator(o().locale, { numeric: true }).compare;
		const list = yield* sortSliced([...found.values()], (a, b) => {
			const x = a.sort,
				y = b.sort;
			if (typeof x === 'number' && typeof y === 'number') return x - y;
			if (typeof x === 'bigint' && typeof y === 'bigint') return x < y ? -1 : x > y ? 1 : 0;
			if (a.path && b.path) {
				// Level by level, so the values of one branch are together.
				for (let k = 0; k < Math.min(a.path.length, b.path.length); k++) {
					const by = order(a.path[k], b.path[k]);
					if (by) return by;
				}
				return a.path.length - b.path.length;
			}
			return order(a.day ?? a.label, b.day ?? b.label);
		});
		const own = typeof c.filter === 'object' ? c.filter.values : undefined;
		if (!own) return { list, blanks };
		// The list of the application, in its order, such as for a server that sends one page of the rows.
		const counts = new Map(list.flatMap((v) => v.values.map((x) => [x, v] as const)));
		return {
			list: own.map((value): FilterValue => {
				const held = typeof value === 'bigint' ? String(value) : value,
					known = counts.get(held);
				return {
					values: [held],
					label: known?.label ?? String(value),
					day: date ? String(value).slice(0, 10) : undefined,
					path: path?.(value),
					count: known?.count ?? 0
				};
			}),
			blanks
		};
	}
	/** A short list comes at once. A long one gives the page its thread between two slices. */
	function values(id: string): ValueList | Promise<ValueList> {
		const work = collect(id);
		let start = performance.now();
		const step = (): ValueList | undefined => {
			for (;;) {
				const next = work.next();
				if (next.done) return next.value;
				if (host.source().length > SLOW && performance.now() - start > SLICE) return undefined;
			}
		};
		const first = step();
		if (first) return first;
		return (async () => {
			let out: ValueList | undefined;
			while (!out && !dead) {
				await new Promise((done) => setTimeout(done));
				start = performance.now();
				out = step();
			}
			return out ?? { list: [], blanks: 0 };
		})();
	}

	const describe = (c: ColumnDef<T>) => ({
		id: c.id,
		name: nameOf(c),
		field: fieldName(c),
		type: typeOf(c),
		custom: c.filterCell,
		operators: typeof c.filter === 'object' ? c.filter.operators : undefined,
		definition: c as ColumnDef<unknown>
	});

	/** What the panels use. */
	const kit = {
		host: host as PluginHost<unknown>,
		words,
		locale: () => o().locale,
		options: () => o() as GridOptions<unknown>,
		column: (id: string) => describe(column(id)!),
		columns: () => columns().filter(filterable).map(describe),
		model: () => model,
		set,
		values,
		clear,
		close,
		/** `true` when the grid has only some rows of the list, so a count of them says nothing. */
		partial: () => !!(o().data as { wiring?: unknown } | undefined)?.wiring,
		/** `true` when the column has a list of values to choose from. */
		listed: (id: string) => {
			const filter = column(id)!.filter;
			return !kit.partial() || (typeof filter === 'object' && !!filter.values);
		}
	};

	const api: GridFilterApi = {
		get model() {
			return model as FilterModel<unknown> | undefined;
		},
		get count() {
			return active() && !o().manualFilter ? count() : host.grid.count;
		},
		get active() {
			return active();
		},
		get quick() {
			return quick;
		},
		search(text) {
			if (text === quick) return;
			quick = text;
			o().onQuickFilterChange?.(text);
			void apply();
		},
		set: (next) => set(next as FilterNode | undefined),
		clear,
		open,
		openBuilder(anchor) {
			// Below the header, so the panel does not go out of the view above the grid.
			void show(
				'builder',
				undefined,
				anchor ?? host.root.querySelector<HTMLElement>('[data-grid-header]') ?? host.root
			);
		},
		refresh: () => void apply(),
		// Not in the type of the api: the side bar shows the panels with `kit`, and a chart that filters the
		// grid keeps all its categories with `without`.
		...({
			kit: () => kit,
			without(name: string) {
				const rest = compile(prune(withColumn(model, name, undefined))),
					also = external();
				return (row: T, i: number) =>
					(!rest || rest(row as never)) && (!also || also(row)) && (!needles.length || matches(i));
			}
		} as object),
		filterable: (id) => {
			const c = column(id);
			return !!c && filterable(c);
		}
	};

	const hooks: PluginHooks<T, { filtering: GridFilterApi }> = {
		source(source) {
			// New rows: nothing that was read before stays.
			texts = new Array(source.length);
			cache = new Uint8Array(source.length);
			types.clear();
			return source;
		},
		filter() {
			if (cache.length !== host.source().length || (!predicate && !needles.length && !external()))
				build();
			if (!active() || o().manualFilter) return null;
			return (_, i) => pass(i);
		},
		headSize: () => (inRow() ? 36 : 0),
		head,
		noRows(cell) {
			if (!active()) return false;
			const text = cell.ownerDocument.createElement('span');
			text.textContent = words().noResults;
			const reset = cell.ownerDocument.createElement('button');
			reset.type = 'button';
			reset.className = 'hkg-clear';
			reset.textContent = words().clearFilters;
			reset.addEventListener('click', () => {
				clear();
				host.grid.focus(-1);
			});
			cell.removeAttribute('aria-disabled');
			cell.append(text, ' ', reset);
			return true;
		},
		key,
		click(e, cell) {
			const target = e.target as HTMLElement;
			const b = target.closest<HTMLElement>('.hkg-fb,.hkg-fr');
			if (!b || !cell.contains(b)) return false;
			if (b.tagName === 'BUTTON') {
				e.preventDefault();
				open(cell.dataset.column!, b);
			}
			return true;
		},
		chrome() {
			adopt(host.root);
		},
		update(changed) {
			const next = changed as Partial<GridOptions<T>>;
			let again = false;
			if ('filter' in next) {
				const pruned = prune(next.filter);
				if (!same(pruned, model)) {
					model = pruned;
					again = true;
				}
			}
			if ('quickFilter' in next && (next.quickFilter ?? '') !== quick) {
				quick = next.quickFilter ?? '';
				again = true;
			}
			if ('externalFilter' in next || 'manualFilter' in next) again = true;
			if ('columns' in next) {
				types.clear();
				texts.fill(undefined);
				again = true;
			}
			// After the grid has its new options. A long pass runs in slices, so typing is never blocked.
			if (again) queueMicrotask(() => void apply());
			return undefined;
		},
		api: { filtering: api },
		destroy() {
			dead = true;
			for (const wait of waits.values()) clearTimeout(wait);
			if (shown) void unmount(shown);
			layer?.remove();
		}
	};
	return { hooks, kit };
}

const two = (n: number) => String(n).padStart(2, '0');
const json = (node: FilterNode | undefined) =>
	JSON.stringify(node, (_, v) => (typeof v === 'bigint' ? String(v) : v));
const same = (a: FilterNode | undefined, b: FilterNode | undefined) => json(a) === json(b);

/** The module of filters for `<Grid {filtering}>`. */
export const filtering = Object.assign(
	<T>(host: PluginHost<T>): PluginHooks<T, { filtering: GridFilterApi }> =>
		createFiltering(host).hooks,
	{
		// For the HTML of the server: the height of the filter row, below the titles.
		reserve: (o: Pick<GridOptions<never>, 'filterDisplay'>) =>
			[0, (o.filterDisplay ?? 'menu') === 'menu' ? 0 : 36] as const
	}
);
