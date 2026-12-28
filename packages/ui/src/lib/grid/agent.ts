/* eslint-disable @typescript-eslint/no-explicit-any -- rows, values and columns of each type go through this file. */
import { filterTypes, moduleTools, visibleFilter, type View } from './agent-modules.js';
import { operatorsOf } from './filter/model.js';
import { LINK, type HandleLink } from './link.js';
import type { MenuKit } from './menu/index.js';
import type { HandleRef } from './handle.svelte.js';
import type { ColumnDef, GridApi, Key } from './core.js';
/** What a tool takes and gives. */
type Json = Record<string, unknown>;
/** The same, inside this file: the input of a model has no type. */
type Loose = Record<string, any>;
export type Tool = {
	name: string;
	description: string;
	inputSchema: Json;
	annotations: {
		readOnlyHint: boolean;
		untrustedContentHint: boolean;
		destructiveHint?: boolean;
		consequentialHint?: boolean;
	};
	execute(input?: Json): Promise<Json>;
};
export type AgentOptions = {
	/** The prefix of the tool names: `orders` gives `orders_query`. Use a different one for each grid of a page. */
	name: string;
	/** The content of the grid, in one sentence. */
	description?: string;
	/** With 'read', the agent can only read. With 'view', the default, it can also sort, select, scroll, and hide columns. */
	access?: 'read' | 'view';
	/** Lets an agent run `onRowAction`. It is off when you do not set it. */
	actions?: { description: string; confirm: (key: Key) => boolean | Promise<boolean> };
	/** Lets an agent change cells, in a grid with the `editing` option. It is off when you do not set it. */
	edit?: {
		description: string;
		confirm: (
			changes: { key: Key; column: string; value: unknown }[]
		) => boolean | Promise<boolean>;
	};
	/** Lets an agent download files, in a grid with `exporting` or `charting`. It is off when you do not set it. */
	export?: {
		description?: string;
		confirm: (file: {
			format: string;
			rows: string;
			columns: string[];
		}) => boolean | Promise<boolean>;
	};
	maxRows?: number;
	onCall?: (tool: string, input: Json, output: Json) => void;
};
const OPS = ['eq', 'neq', 'contains', 'in', 'gt', 'gte', 'lt', 'lte', 'empty', 'notEmpty'] as const;
type Cond = { column: string; op: (typeof OPS)[number]; value?: unknown };
class Fail extends Error {
	constructor(
		m: string,
		public extra: Json = {}
	) {
		super(m);
	}
}
/** What an optional module of the grid gets to add its own tool. */
export type ToolKit = {
	options: AgentOptions;
	add(
		name: string,
		description: string,
		inputSchema: Json,
		readOnly: boolean,
		run: (input: Loose) => unknown,
		annotations?: Partial<Tool['annotations']>
	): void;
	/** A column that the agent can see. It fails for a different id. */
	column(id: unknown): { id: string };
	/** `true` when a column id or a field is one that the agent can see. */
	field(name: string): boolean;
	/** `true` when the grid is sorted by a column that the agent cannot see. */
	secret(): boolean;
	/** The list in the order of the view. With `secret`, the order of the view tells the hidden values: then it is the order of the data. */
	order<R>(list: R[], key: (item: R) => Key): R[];
	fail(message: string): never;
};
/** A handle of `gridFor`, or the grid that `createGrid` gives. */
type AnyGrid<T> = GridApi<T> | HandleRef<T, unknown, unknown, boolean>;
function mounted<T>(grid: AnyGrid<T>): GridApi<T> {
	const link = (grid as { [LINK]?: HandleLink<T> })[LINK];
	if (!link) return grid as GridApi<T>;
	const live = link.api();
	if (!live) throw new Error('[Grid]: the tools of an agent need a mounted grid.');
	return live;
}
/**
 * The tools of the grid, for WebMCP or for each SDK that lets a model call tools. With a handle, call it after
 * the grid mounts.
 */
export function gridTools<T>(given: AnyGrid<T>, opt: AgentOptions): Tool[] {
	const grid = mounted(given);
	const max = opt.maxRows ?? 200;
	/** The ids and the fields of the columns with `agent: false`. */
	const closed = () =>
		new Set(
			grid.columns.filter((c) => c.agent === false).flatMap((c) => [c.id, c.accessorKey ?? c.id])
		);
	const open = () => {
		const off = closed();
		return grid.columns.filter(
			(c) =>
				c.agent !== false &&
				c.kind !== 'selection' &&
				// The column of the groups has the values of the grouped columns.
				!(off.size && c.id.startsWith('hkg:'))
		);
	};
	/**
	 * `true` when the grid is sorted by a column that the agent cannot see. The order of the rows then
	 * tells its values, so no tool gives that order.
	 */
	const secret = () => {
		const off = closed();
		if (!off.size) return false;
		const all = grid.sorting?.descriptors ?? (grid.sort ? [grid.sort] : []);
		return all.some(
			({ column }) =>
				off.has(column) ||
				(column.startsWith('hkg:') && !!grid.expansion?.groupBy.some((id) => off.has(id)))
		);
	};
	const view: View = {
		secret,
		columns: open,
		allowed: (name) =>
			!closed().has(name) && open().some((c) => c.id === name || c.accessorKey === name),
		pinned: (id) => {
			// With menus the user moves the pins, and the columns of the application do not change.
			const kit = (grid.menus as unknown as { kit?: () => MenuKit } | undefined)?.kit?.();
			const part = kit?.layout().find((c) => c.id === id)?.part;
			if (part) return part === 'middle' ? null : part;
			return grid.columns.find((c) => c.id === id)?.pin ?? null;
		}
	};
	const col = (id: unknown): ColumnDef<T> => {
		const c = open().find((c) => c.id === id);
		if (!c)
			throw new Fail(`Unknown column: ${String(id)}`, { validColumns: open().map((c) => c.id) });
		return c;
	};
	const plain = (v: unknown) =>
		v instanceof Date
			? v.toISOString()
			: typeof v === 'bigint'
				? String(v)
				: v === undefined
					? null
					: typeof v === 'object' && v !== null
						? JSON.stringify(v)
						: v;
	/** A value in an answer: a very long text does not fill the context of the model. */
	const shown = (v: unknown) => {
		const out = plain(v);
		return typeof out === 'string' && out.length > 1000 ? `${out.slice(0, 1000)}…` : out;
	};
	const num = (v: unknown) =>
		v instanceof Date
			? v.getTime()
			: typeof v === 'number'
				? v
				: typeof v === 'string' && v.trim() !== ''
					? Number.isNaN(+v)
						? Date.parse(v)
						: +v
					: NaN;
	function matcher(where: unknown) {
		if (where === undefined) return () => true;
		if (!Array.isArray(where)) throw new Fail('where must be an array of {column, op, value}');
		const t = (where as Cond[]).map((w) => {
			const c = col(w?.column);
			if (!OPS.includes(w.op)) throw new Fail(`Unknown op: ${String(w.op)}`, { validOps: OPS });
			if (w.op === 'in' && !Array.isArray(w.value)) throw new Fail('op "in" needs an array value');
			const lo = (v: unknown) => String(plain(v) ?? '').toLowerCase(),
				s = lo(w.value),
				n = num(w.value),
				set = w.op === 'in' ? new Set((w.value as unknown[]).map(lo)) : null;
			if (/^[gl]t/.test(w.op) && Number.isNaN(n))
				throw new Fail(`op "${w.op}" needs a number or ISO date`);
			return (p: number) => {
				const v = grid.valueAt(p, c);
				switch (w.op) {
					case 'eq':
						return lo(v) === s;
					case 'neq':
						return lo(v) !== s;
					case 'contains':
						return lo(v).includes(s) || grid.textAt(p, c).toLowerCase().includes(s);
					case 'in':
						return set!.has(lo(v));
					case 'gt':
						return num(v) > n;
					case 'gte':
						return num(v) >= n;
					case 'lt':
						return num(v) < n;
					case 'lte':
						return num(v) <= n;
					case 'empty':
						return v == null || v === '';
					default:
						return !(v == null || v === '');
				}
			};
		});
		return (p: number) => t.every((f) => f(p));
	}
	/** Runs `each` for each row that matches, also for the rows in closed groups. */
	function rows(where: unknown, each: (p: number) => void) {
		const f = matcher(where),
			hide = secret();
		grid.withAllRows(() => {
			// The server sorts its rows, so the order of the keys takes the place of the order of the data.
			const later: [Key, number][] | null = hide && !Array.isArray(grid.options.data) ? [] : null;
			for (let p = 0; p < grid.count; p++)
				if (!grid.isSectionAt(p) && grid.rowAt(p) !== undefined && f(p)) {
					if (later) later.push([grid.keyAt(p), p]);
					else each(p);
				}
			later?.sort(([a], [b]) => (a < b ? -1 : 1)).forEach(([, p]) => each(p));
		}, hide);
	}
	function order<R>(list: R[], key: (item: R) => Key): R[] {
		if (!secret()) return list;
		const places = new Map<Key, number>();
		rows(undefined, (p) => places.set(grid.keyAt(p), places.size));
		return [...list].sort((a, b) => (places.get(key(a)) ?? -1) - (places.get(key(b)) ?? -1));
	}
	const type = (c: ColumnDef<T>) =>
		grid.withAllRows(() => {
			for (let p = 0; p < Math.min(grid.count, 50); p++) {
				const v = grid.valueAt(p, c);
				if (v != null && !grid.isSectionAt(p)) return v instanceof Date ? 'date' : typeof v;
			}
			return 'unknown';
		});
	const sorts = () => {
		const own = new Set(open().map((c) => c.id));
		const all = grid.sorting?.descriptors ?? (grid.sort ? [grid.sort] : []);
		return all.filter((s) => own.has(s.column));
	};
	const state = () => {
		const [from, to] = grid.range,
			hid = new Set(grid.hiddenColumns),
			o = open().map((c) => c.id),
			s = grid.sort,
			groups = grid.expansion?.groupBy ?? [],
			// The levels after a hidden one have its values in their names.
			level = groups.findIndex((id) => !view.allowed(id)),
			pages = grid.pagination;
		return {
			rowCount: grid.count,
			// After `reveal`, these tell the place of a row among the others.
			...(!secret() && { visibleRows: { from, to: Math.max(from, to - 1) } }),
			sort: s && o.includes(s.column) ? s : null,
			...(grid.sorting && sorts().length > 1 && { sorts: sorts() }),
			selectionMode: grid.options.selectionMode,
			selectedCount: grid.selection.size,
			hiddenColumns: o.filter((c) => hid.has(c)),
			...(grid.filtering?.active && visibleFilter(grid, view)),
			...(groups.length && { groupBy: level < 0 ? groups : groups.slice(0, level) }),
			...(pages && {
				page: {
					page: pages.page,
					pageSize: pages.pageSize,
					pageCount: pages.pageCount,
					total: pages.total
				}
			}),
			...(grid.pivot?.active && { pivot: true }),
			...(grid.chart?.isOpen && { chartOpen: true })
		};
	};
	const where = {
		type: 'array',
		description: 'Conditions joined with AND. Text comparison ignores case.',
		items: {
			type: 'object',
			properties: {
				column: { type: 'string' },
				op: { type: 'string', enum: OPS },
				value: {
					description:
						'Array for "in". Number or ISO date for gt/gte/lt/lte. Omit for empty/notEmpty.'
				}
			},
			required: ['column', 'op'],
			additionalProperties: false
		}
	};
	const obj = (properties: Loose, required: string[] = []) => ({
		type: 'object',
		properties,
		required,
		additionalProperties: false
	});
	const tools: Tool[] = [],
		add = (
			n: string,
			description: string,
			inputSchema: Loose,
			read: boolean,
			run: (i: Loose) => Json | Promise<Json>,
			extra: Loose = {}
		) =>
			tools.push({
				name: `${opt.name}_${n}`,
				description,
				inputSchema,
				annotations: { readOnlyHint: read, untrustedContentHint: read, ...extra },
				async execute(input = {}) {
					let out: Json;
					try {
						const bad = Object.keys(input).filter((k) => !(k in inputSchema.properties)),
							miss = (inputSchema.required as string[]).filter((k) => input[k] === undefined);
						if (bad.length || miss.length)
							throw new Fail(
								[bad.length && `Unknown input: ${bad}`, miss.length && `Missing input: ${miss}`]
									.filter(Boolean)
									.join('. '),
								{ validInput: Object.keys(inputSchema.properties) }
							);
						out = { ok: true, ...(await run(input)) };
					} catch (e) {
						if (!(e instanceof Fail)) console.error(e);
						out = {
							ok: false,
							error: e instanceof Fail ? e.message : 'Internal error',
							...(e instanceof Fail ? e.extra : {})
						};
					}
					opt.onCall?.(this.name, input, out);
					return out;
				}
			});
	const about = opt.description ? ` Grid: ${opt.description}` : '';
	/** The modules that are on. */
	const features = () =>
		[
			grid.filtering && 'filter',
			grid.sorting && 'multiSort',
			grid.menus && 'columnOrder',
			grid.expansion && 'groups',
			grid.pivot && 'pivot',
			grid.ranges && 'cellRanges',
			grid.edit && 'edit',
			grid.formulas && 'formulas',
			grid.pagination && 'pages',
			grid.exports && 'export',
			grid.chart && 'chart'
		].filter(Boolean);
	/** The most columns in one answer. */
	const WIDE = 60;
	add(
		'describe',
		`Columns, types and current state of the grid. Call this first.${about}`,
		obj({ offset: { type: 'integer', minimum: 0, description: 'For more columns.' } }),
		true,
		(i) => {
			const all = open(),
				from = Math.max(0, i.offset | 0),
				filters = filterTypes(grid, view),
				kinds = new Map(filters.map((f) => [f.id, f.type])),
				on = features();
			return {
				description: opt.description ?? null,
				columns: all.slice(from, from + WIDE).map((c) => {
					const label = c.textValue ?? c.header ?? c.id,
						kind = type(c),
						filter = kinds.get(c.id);
					return {
						id: c.id,
						...(label !== c.id && { label }),
						type: kind,
						...(c.description && { description: c.description }),
						...(c.sortable && { sortable: true }),
						...(filter && { filter })
					};
				}),
				...(from + WIDE < all.length && { nextOffset: from + WIDE }),
				...(on.length && { features: on }),
				...(filters.length && {
					filterOps: Object.fromEntries(
						[...new Set(kinds.values())].map((kind) => [kind, operatorsOf(kind)])
					)
				}),
				...state()
			};
		}
	);
	add(
		'query',
		`Read rows, in the current sort order. Reads all rows, not only the visible ones. Returns rows as arrays that follow "columns". Max ${max} rows per call; use nextOffset for more. For totals use ${opt.name}_aggregate instead of reading rows.`,
		obj({
			where,
			columns: { type: 'array', items: { type: 'string' }, description: 'Default: all.' },
			offset: { type: 'integer', minimum: 0 },
			limit: { type: 'integer', minimum: 1, maximum: max, description: 'Default 20.' },
			selectedOnly: { type: 'boolean' }
		}),
		true,
		(i) => {
			const cs = i.columns ? (i.columns as string[]).map(col) : open(),
				from = Math.max(0, i.offset | 0),
				lim = Math.min(max, Math.max(1, (i.limit ?? 20) | 0));
			let n = 0;
			const keys: Key[] = [],
				out: unknown[][] = [];
			rows(i.where, (p) => {
				if (i.selectedOnly && !grid.isSelectedAt(p)) return;
				if (n >= from && out.length < lim) {
					keys.push(grid.keyAt(p));
					out.push(cs.map((c) => shown(grid.valueAt(p, c))));
				}
				n++;
			});
			return {
				total: n,
				columns: cs.map((c) => c.id),
				keys,
				rows: out,
				nextOffset: from + out.length < n ? from + out.length : null
			};
		}
	);
	add(
		'aggregate',
		'Count rows, or compute sum, avg, min and max, with an optional group. Uses all rows that match.',
		obj({
			where,
			groupBy: { type: 'string' },
			metrics: {
				type: 'array',
				items: obj(
					{
						op: { type: 'string', enum: ['sum', 'avg', 'min', 'max'] },
						column: { type: 'string' }
					},
					['op', 'column']
				)
			},
			limit: { type: 'integer', minimum: 1, maximum: max },
			offset: { type: 'integer', minimum: 0, description: 'Of the groups.' }
		}),
		true,
		(i) => {
			const g = i.groupBy === undefined ? null : col(i.groupBy),
				ms = ((i.metrics ?? []) as Loose[]).map((m) => {
					if (!['sum', 'avg', 'min', 'max'].includes(m.op))
						throw new Fail(`Unknown metric: ${m.op}`);
					return { op: m.op as string, c: col(m.column) };
				}),
				acc = new Map<
					unknown,
					{ n: number; m: { s: number; k: number; lo: number; hi: number }[] }
				>();
			let total = 0;
			rows(i.where, (p) => {
				total++;
				const k = g ? shown(grid.valueAt(p, g)) : null;
				let a = acc.get(k);
				if (!a)
					acc.set(
						k,
						(a = { n: 0, m: ms.map(() => ({ s: 0, k: 0, lo: Infinity, hi: -Infinity })) })
					);
				a.n++;
				for (let j = 0; j < ms.length; j++) {
					const v = num(grid.valueAt(p, ms[j].c));
					if (Number.isNaN(v)) continue;
					const x = a.m[j];
					x.s += v;
					x.k++;
					if (v < x.lo) x.lo = v;
					if (v > x.hi) x.hi = v;
				}
			});
			const lim = Math.min(max, i.limit ?? 50),
				from = Math.max(0, i.offset | 0),
				all = [...acc].sort((a, b) => b[1].n - a[1].n);
			if (!g && !all.length)
				all.push([null, { n: 0, m: ms.map(() => ({ s: 0, k: 0, lo: 0, hi: 0 })) }]);
			return {
				total,
				groupCount: g ? acc.size : null,
				...(from + lim < all.length && { nextOffset: from + lim }),
				groups: all.slice(from, from + lim).map(([k, a]) => ({
					...(g ? { group: k } : {}),
					count: a.n,
					...Object.fromEntries(
						ms.map(({ op, c }, j) => [
							`${op}_${c.id}`,
							a.m[j].k
								? op === 'sum'
									? a.m[j].s
									: op === 'avg'
										? a.m[j].s / a.m[j].k
										: op === 'min'
											? a.m[j].lo
											: a.m[j].hi
								: null
						])
					)
				}))
			};
		}
	);
	if (opt.access !== 'read') {
		const directions = ['ascending', 'descending'];
		const sortKey = (id: unknown, direction: unknown) => {
			const c = col(id);
			if (!c.sortable)
				throw new Fail(`Column is not sortable: ${c.id}`, {
					sortableColumns: open()
						.filter((c) => c.sortable)
						.map((c) => c.id)
				});
			if (direction !== undefined && !directions.includes(direction as string))
				throw new Fail('direction must be ascending or descending');
			return {
				column: c.id,
				direction: (direction ?? 'ascending') as 'ascending' | 'descending'
			};
		};
		add(
			'sort',
			'Sort the grid that the user sees. Omit column to remove the sort.' +
				(grid.sorting ? ' For more than one column, give "by", the first key first.' : ''),
			obj({
				column: { type: 'string' },
				direction: { type: 'string', enum: directions },
				...(grid.sorting && {
					by: {
						type: 'array',
						items: obj(
							{ column: { type: 'string' }, direction: { type: 'string', enum: directions } },
							['column']
						)
					}
				})
			}),
			false,
			(i) => {
				if (i.by !== undefined && !Array.isArray(i.by)) throw new Fail('by must be a list');
				const keys = i.by
					? (i.by as Loose[]).map((k) => sortKey(k?.column, k?.direction))
					: i.column === undefined
						? []
						: [sortKey(i.column, i.direction)];
				if (grid.sorting) grid.sorting.set(keys);
				else grid.setSort(keys[0]);
				return state();
			}
		);
		add(
			'reveal',
			'Scroll the grid to a row, so the user sees it. Does not move the keyboard focus.',
			obj({ key: { type: ['string', 'number'] } }, ['key']),
			false,
			(i) => {
				if (!grid.scrollToRow(i.key))
					throw new Fail(`No row with key ${i.key}. Get keys from ${opt.name}_query.`);
				return state();
			}
		);
		const menus = grid.menus;
		const columnList = { type: 'array', items: { type: 'string' } };
		add(
			'columns',
			`Show, hide${menus ? ', move, pin' : ''} and resize columns.`,
			obj({
				show: columnList,
				hide: columnList,
				width: {
					type: 'array',
					items: obj({ column: { type: 'string' }, pixels: { type: 'number' } }, [
						'column',
						'pixels'
					])
				},
				...(menus && {
					order: { ...columnList, description: 'These columns go first, in this order.' },
					pinLeft: columnList,
					pinRight: columnList,
					unpin: columnList
				})
			}),
			false,
			(i) => {
				const lists = (name: string): string[] => {
					if (i[name] !== undefined && !Array.isArray(i[name]))
						throw new Fail(`${name} must be a list`);
					return (i[name] ?? []).map((id: unknown) => col(id).id);
				};
				// Each input is checked before something changes.
				const show = lists('show'),
					hide = lists('hide'),
					order = lists('order'),
					pins = [
						...lists('pinLeft').map((id) => [id, 'left'] as const),
						...lists('pinRight').map((id) => [id, 'right'] as const),
						...lists('unpin').map((id) => [id, null] as const)
					];
				if (i.width !== undefined && !Array.isArray(i.width))
					throw new Fail('width must be a list');
				const widths = ((i.width ?? []) as Loose[]).map((w) => {
					const id = col(w?.column).id;
					if (!(typeof w.pixels === 'number' && w.pixels >= 20 && w.pixels <= 2000))
						throw new Fail('pixels must be a number from 20 to 2000');
					return [id, w.pixels] as const;
				});
				const h = new Set(grid.hiddenColumns);
				for (const id of show) h.delete(id);
				for (const id of hide) h.add(id);
				if (grid.columns.every((c) => h.has(c.id) || c.kind === 'selection'))
					throw new Fail('At least one column must stay visible');
				if (show.length || hide.length) grid.setHiddenColumns(h);
				if (menus && order.length) {
					// The other columns keep their places.
					const own = open().map((c) => c.id);
					const queue = [...new Set([...order, ...menus.order.filter((id) => own.includes(id))])];
					menus.setOrder(menus.order.map((id) => (own.includes(id) ? queue.shift()! : id)));
				}
				for (const [id, side] of pins) menus?.pin(id, side);
				for (const [id, pixels] of widths) grid.setColumnWidth(id, pixels);
				const own = new Set(open().map((c) => c.id));
				return {
					...state(),
					...(menus && order.length && { order: menus.order.filter((id) => own.has(id)) }),
					...(pins.length && {
						pinned: Object.fromEntries(
							open().flatMap((c) => {
								const side = view.pinned(c.id);
								return side ? [[c.id, side]] : [];
							})
						)
					})
				};
			}
		);
		add(
			'select',
			'Select rows by key or by condition. Give keys, where, or all. Disabled rows are skipped and counted in "skipped".',
			obj({
				mode: {
					type: 'string',
					enum: ['replace', 'add', 'remove'],
					description: 'Default replace.'
				},
				keys: { type: 'array', items: { type: ['string', 'number'] } },
				where,
				all: { type: 'boolean' }
			}),
			false,
			(i) => {
				if (grid.options.selectionMode === 'none') throw new Fail('This grid has no row selection');
				if (i.mode !== undefined && !['replace', 'add', 'remove'].includes(i.mode))
					throw new Fail('mode must be replace, add or remove');
				if ((i.keys ? 1 : 0) + (i.where ? 1 : 0) + (i.all ? 1 : 0) !== 1)
					throw new Fail('Give exactly one of: keys, where, all');
				const ks = i.keys ? new Set<Key>(i.keys) : null,
					hit: Key[] = [];
				let skipped = 0;
				rows(i.where, (p) => {
					const k = grid.keyAt(p);
					if (ks && !ks.delete(k)) return;
					if (grid.isSelectableAt(p)) hit.push(k);
					else skipped++;
				});
				const next =
					i.mode === 'add' || i.mode === 'remove' ? new Set(grid.selection) : new Set<Key>();
				for (const k of hit)
					if (i.mode === 'remove') next.delete(k);
					else next.add(k);
				if (grid.options.selectionMode === 'single' && next.size > 1)
					throw new Fail('This grid allows one selected row');
				grid.setSelectedKeys(next, false);
				return {
					matched: hit.length,
					skipped,
					unknownKeys: ks ? [...ks].slice(0, 20) : [],
					selectedCount: grid.selection.size
				};
			}
		);
	}
	const act = opt.actions;
	if (act && grid.options.onRowAction)
		add(
			'run_action',
			`${act.description} The user must confirm.`,
			obj({ key: { type: ['string', 'number'] } }, ['key']),
			false,
			async (i) => {
				const p = grid.indexOfKey(i.key);
				if (p < 0) throw new Fail(`No row with key ${i.key}`);
				if (grid.isSectionAt(p) || grid.isDisabledAt(p)) throw new Fail('This row has no action');
				if ((await act.confirm(i.key)) !== true) throw new Fail('The user did not confirm');
				grid.pressRow(i.key);
				return { key: i.key };
			},
			{ destructiveHint: true, consequentialHint: true }
		);
	const kit: ToolKit = {
		options: opt,
		add,
		column: col,
		field: view.allowed,
		secret,
		order,
		fail: (message) => {
			throw new Fail(message);
		}
	};
	if (opt.access !== 'read') grid.edit?.tools?.(kit);
	grid.ranges?.tools?.(kit);
	grid.expansion?.tools?.(kit);
	grid.pivot?.tools?.(kit);
	grid.formulas?.tools?.(kit);
	moduleTools(kit, grid, view, opt, state);
	return tools;
}
/** Registers the tools with WebMCP when the browser has it. `stop` removes them. */
export function exposeToAgents<T>(given: AnyGrid<T>, opt: AgentOptions) {
	const grid = mounted(given);
	const tools = gridTools(grid, opt),
		ac = new AbortController(),
		mc =
			(grid.root.ownerDocument as any).modelContext ?? (globalThis.navigator as any)?.modelContext;
	const ready = mc?.registerTool
		? Promise.all(
				tools.map(async (t) =>
					mc.registerTool({ ...t, execute: (i: Json) => t.execute(i) }, { signal: ac.signal })
				)
			).then(
				() => true,
				(e) => {
					if (!ac.signal.aborted) console.warn('WebMCP:', e);
					return false;
				}
			)
		: Promise.resolve(false);
	return { tools, ready, stop: () => ac.abort() };
}
