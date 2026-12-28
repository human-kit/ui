/* eslint-disable @typescript-eslint/no-explicit-any -- the modules of each round are random, so no type can say which ones there are */
/**
 * Random rounds: a grid with random modules gets random changes, and each step checks the page. At the end, a
 * new grid that starts with the same state must look the same. A round is its seed, so a failure repeats:
 * `VITE_FROM=188 VITE_SEEDS=1 vitest run grid-random` runs one, and `VITE_STEPS` and `VITE_DENSE` change the
 * length of a round and how many modules are on.
 */
import { render } from 'vitest-browser-svelte';
import { afterEach, expect, it } from 'vitest';
import Fixture from './grid-random-test.svelte';

const SEEDS = Number((import.meta as any).env.VITE_SEEDS ?? 24),
	FROM = Number((import.meta as any).env.VITE_FROM ?? 1);
const DENSE = Number((import.meta as any).env.VITE_DENSE ?? 0.45);
const STEPS = Number((import.meta as any).env.VITE_STEPS ?? 40);
function rng(seed: number) {
	let a = (seed * 2654435761) >>> 0;
	return () => {
		a |= 0;
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
const frame = () => new Promise((r) => requestAnimationFrame(() => r(0)));
const settle = async () => {
	for (let i = 0; i < 3; i++) await frame();
};
let uid = 0;
const make = (r: () => number) => {
	const id = ++uid;
	return {
		id,
		name: `N${String(Math.floor(r() * 900)).padStart(3, '0')}`,
		country: r() < 0.05 ? null : ['AR', 'BR', 'CL', 'UY'][Math.floor(r() * 4)],
		total: r() < 0.05 ? null : Math.floor(r() * 500),
		done: r() < 0.5,
		parent: id > 1 && r() < 0.6 ? 1 + Math.floor(r() * (id - 1)) : null,
		section: r() < 0.06,
		date: `2026-0${1 + Math.floor(r() * 9)}-1${Math.floor(r() * 9)}`
	};
};
const snap = (root: HTMLElement) => {
	const q = root.querySelector<HTMLElement>('[role=grid],[role=treegrid]')!;
	const rows = [...q.querySelectorAll<HTMLElement>('[role=row]')].filter(
		(x) => x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden'
	);
	return { grid: q, rows };
};
const sig = (root: HTMLElement) => {
	const { grid, rows } = snap(root);
	const box = grid.getBoundingClientRect();
	const headEnd = Math.max(
		...[...grid.querySelectorAll('[role=columnheader]')].map(
			(h) => h.getBoundingClientRect().bottom
		)
	);
	const out: string[] = [];
	for (const row of rows) {
		const b = row.getBoundingClientRect();
		if (
			b.bottom <= box.top + 1 ||
			(!row.querySelector('[role=columnheader]') && b.bottom <= headEnd + 1) ||
			b.top >= box.bottom - 1
		)
			continue;
		const pinEnd = Math.max(
			box.left,
			...[...row.querySelectorAll('[data-pinned=left]')].map((c) => c.getBoundingClientRect().right)
		);
		const pinStart = Math.min(
			box.right,
			...[...row.querySelectorAll('[data-pinned=right]')].map((c) => c.getBoundingClientRect().left)
		);
		const cells = [
			...row.querySelectorAll<HTMLElement>('[role=gridcell],[role=rowheader],[role=columnheader]')
		]
			.filter((c) => {
				const k = c.getBoundingClientRect();
				return (
					k.width &&
					k.right > box.left + 1 &&
					k.left < (c.hasAttribute('data-pinned') ? box.right : pinStart) - 1 &&
					(c.hasAttribute('data-pinned') || (k.left < pinStart - 1 && k.right > pinEnd + 1)) &&
					getComputedStyle(c).visibility !== 'hidden'
				);
			})
			.map((c) => ({
				x: Math.round(c.getBoundingClientRect().left - box.left),
				t: `${c.getAttribute('aria-colindex')}@${Math.round(c.getBoundingClientRect().left - box.left)}:${(c.innerText || '').trim().split(/\s+/).sort().join(' ')}`
			}))
			.sort((p, q) => p.x - q.x)
			.map((c) => c.t);
		out.push(
			`${Math.round(b.top - box.top)} r${row.getAttribute('aria-rowindex')} l${row.getAttribute('aria-level')} e${row.getAttribute('aria-expanded')} s${row.getAttribute('aria-selected')} | ${cells.join(' | ')}`
		);
	}
	out.sort((p, q) => parseInt(p) - parseInt(q));
	return [
		`rows=${grid.getAttribute('aria-rowcount')} cols=${grid.getAttribute('aria-colcount')} role=${grid.role} w=${grid.scrollWidth} h=${grid.scrollHeight}`,
		...out
	];
};
let rowNav = false;
function check(root: HTMLElement): string[] {
	const bad: string[] = [];
	const { grid, rows } = snap(root);
	const box = grid.getBoundingClientRect();
	const headEnd = Math.max(
		...[...grid.querySelectorAll('.hkg-head [role=row], .hkg-stick [role=row]')].map(
			(h) => h.getBoundingClientRect().bottom
		)
	);
	const body = rows
		.filter((r) => r.closest('[data-grid-body],.hkg-body'))
		.map((r) => r.getBoundingClientRect())
		.filter((b) => b.bottom > headEnd && b.top < box.bottom)
		.sort((a, b) => a.top - b.top);
	for (let i = 1; i < body.length; i++)
		if (Math.abs(body[i].top - body[i - 1].bottom) > 1.5) {
			bad.push(
				`gap/overlap ${body[i - 1].bottom.toFixed(1)} -> ${body[i].top.toFixed(1)} ${sig(root).join('\n@@   ')}`
			);
			break;
		}
	const idx = rows
		.filter((r) => !r.closest('[aria-hidden=true]'))
		.map((r) => r.getAttribute('aria-rowindex'));
	if (new Set(idx).size !== idx.length) bad.push('aria-rowindex repeated: ' + idx.join());
	const tabs = [...grid.querySelectorAll<HTMLElement>('[tabindex="0"]')]
		.concat(grid.tabIndex === 0 ? [grid] : [])
		.filter(
			(e) =>
				e.getClientRects().length &&
				!(e.classList.contains('hkg-st') && e.parentElement!.tabIndex === 0) &&
				!(e.classList.contains('hkg-cb') && rowNav && !e.closest('.hkg-head'))
		);
	if (tabs.length !== 1)
		bad.push(`tab stops: ${tabs.length} ${tabs.map((t) => t.className + '/' + t.role).join(' ')}`);
	const ids = [...root.querySelectorAll('[id]')].map((e) => e.id);
	if (new Set(ids).size !== ids.length) bad.push('id repeated');
	for (const e of root.querySelectorAll(
		'[aria-controls],[aria-labelledby],[aria-describedby],[aria-activedescendant]'
	))
		for (const a of ['aria-labelledby', 'aria-describedby', 'aria-activedescendant'])
			for (const id of (e.getAttribute(a) ?? '').split(/\s+/).filter(Boolean))
				if (!document.getElementById(id)) bad.push(`${a} -> missing ${id}`);
	return bad;
}
const NAMES = [
	'editing',
	'ranges',
	'grouping',
	'detail',
	'filtering',
	'sorting',
	'menus',
	'columnMoving',
	'headerGroups',
	'rowPinning',
	'pagination',
	'notes',
	'renaming',
	'duplicating',
	'calculating',
	'showingValues',
	'finding',
	'exporting',
	'rowSpanning',
	'transactions',
	'rowDragging',
	'cellFlash',
	'tooltips',
	'groupEditing',
	'overlays',
	'numbers',
	'checks',
	'tree',
	'sections'
];

const errors: string[] = [];
addEventListener('error', (e) => errors.push('error ' + e.message));
addEventListener('unhandledrejection', (e) =>
	errors.push('rejection ' + (e.reason?.stack ?? e.reason))
);
for (const k of ['error', 'warn'] as const) {
	const was = console[k];
	console[k] = (...a: any[]) => {
		errors.push(k + ' ' + a.map(String).join(' ').slice(0, 300));
		was(...a);
	};
}
afterEach(() => {
	document.body.innerHTML = '';
});

for (let seed = FROM; seed < FROM + SEEDS; seed++)
	it(`seed ${seed}`, { timeout: 60000 }, async () => {
		const r = rng(seed);
		const int = (n: number) => Math.floor(r() * n),
			pick = <T>(a: readonly T[]): T => a[int(a.length)];
		uid = 0;
		const first = Array.from({ length: pick([0, 3, 30, 120, 400]) }, () => make(r));
		const on = Object.fromEntries(NAMES.map((n) => [n, r() < DENSE]));
		const init0 = {
			__totals: pick([undefined, 'top', 'bottom', 'none']),
			__grand: pick([undefined, 'bottom', 'top'])
		};
		if (r() < 0.7) on.sections = false;
		if (r() < 0.5) on.tree = false;
		if (on.tree) {
			on.grouping = false;
			on.rowDragging = false;
			on.sections = false;
			on.groupEditing = false;
		}
		if (!on.editing || !on.grouping) on.groupEditing = false;
		if (on.sections) {
			on.rowSpanning = false;
		}
		const lives = {
			rowHeight: [undefined, 24, 40, 'auto'],
			keyboardNavigation: [undefined, 'row', 'none'],
			selectionMode: ['multiple', 'single', 'none'],
			selectionBehavior: ['toggle', 'replace', 'checkbox']
		} as Record<string, any[]>;
		const live0: any = {};
		for (const [k, v] of Object.entries(lives)) if (r() < 0.25) live0[k] = pick(v);
		if (live0.keyboardNavigation === 'none') delete live0.keyboardNavigation;
		if (on.grouping) {
			lives.groupDisplay = ['column', 'columns', 'rows', 'inline'];
			lives.stickyGroups = [true, false];
			lives.groupSelects = ['filtered', 'all', 'self'];
			lives.keepGroupedColumns = [true, false];
			for (const k of ['groupDisplay', 'stickyGroups', 'groupSelects', 'keepGroupedColumns'])
				if (r() < 0.4) live0[k] = pick(lives[k]);
		}
		if (on.pagination) {
			lives.fit = [undefined];
		} else lives.fit = [undefined, true];
		(init0 as any).__live = live0;
		(init0 as any).__dir = r() < 0.2 ? 'rtl' : undefined;
		if (on.detail) (init0 as any).detailHeight = 60;
		if (!on.grouping) {
			delete (init0 as any).__totals;
			delete (init0 as any).__grand;
		}
		let A: any;
		const a = render(
			Fixture as any,
			{ first, on, init: init0, onready: (x: any) => (A = x) } as any
		);
		await settle();
		const log: string[] = [];
		const g = () => A.grid;
		const cols = () => g().visibleColumns.map((c: any) => c.id);
		const known = ['name', 'country', 'total', 'done', 'date', 'double', 'x0', 'x1', 'x5', 'x11'];
		const key = () => {
			const n = g().count;
			if (!n) return undefined;
			const p = int(n);
			return g().isSectionAt(p) ? undefined : g().keyAt(p);
		};
		const root = a.container as HTMLElement;
		const el = () => root.querySelector<HTMLElement>('[role=grid],[role=treegrid]')!;
		const press = (k: string, o: any = {}) =>
			document.activeElement!.dispatchEvent(
				new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...o })
			);
		const ops: [string, () => unknown][] = [
			[
				'scroll',
				() => {
					const e = el();
					e.scrollTop = r() * e.scrollHeight;
					e.scrollLeft = r() * e.scrollWidth;
				}
			],
			[
				'scrollBy',
				() => {
					const e = el();
					e.scrollTop += (r() - 0.5) * 300;
					e.scrollLeft += (r() - 0.5) * 300;
				}
			],
			[
				'sort',
				() =>
					g().setSort(
						r() < 0.2
							? undefined
							: { column: pick(known), direction: pick(['ascending', 'descending']) }
					)
			],
			['hide', () => g().setHiddenColumns(known.filter(() => r() < 0.2))],
			['width', () => g().setColumnWidth(pick(known), 40 + int(300))],
			['autosize', () => g().autoSizeColumn(pick(known))],
			[
				'select',
				() => {
					const ks = Array.from({ length: int(5) }, key).filter((k) => k !== undefined);
					g().setSelectedKeys(new Set(ks));
				}
			],
			['selectAll', () => (r() < 0.5 ? g().selectAll() : g().clearSelection())],
			[
				'add',
				() => {
					const it = A.get().slice();
					it.splice(int(it.length + 1), 0, ...Array.from({ length: 1 + int(4) }, () => make(r)));
					A.set(it);
				}
			],
			[
				'remove',
				() => {
					const p = r() * 0.3;
					A.set(A.get().filter(() => r() > p));
				}
			],
			[
				'change',
				() =>
					A.set(
						A.get().map((x: any) =>
							r() < 0.2
								? { ...x, total: int(500), name: `C${int(999)}`, country: pick(['AR', 'BR', null]) }
								: x
						)
					)
			],
			[
				'shuffle',
				() =>
					A.set(
						A.get()
							.slice()
							.sort(() => r() - 0.5)
					)
			],
			['empty', () => r() < 0.3 && A.set([])],
			['refill', () => A.get().length === 0 && A.set(Array.from({ length: 60 }, () => make(r)))],
			['focus', () => g().count && g().focus(int(g().count), pick(cols()))],
			[
				'keys',
				async () => {
					if (!el().contains(document.activeElement)) return;
					for (let i = 0; i < 6; i++) {
						press(
							pick(
								document.activeElement?.closest('.hkg-head')
									? ['ArrowDown', 'ArrowLeft', 'ArrowRight']
									: [
											'ArrowDown',
											'ArrowUp',
											'ArrowLeft',
											'ArrowRight',
											'Home',
											'End',
											'PageDown',
											'PageUp',
											' '
										]
							)
						);
						if (r() < 0.5) await frame();
					}
				}
			],
			['blur', () => (document.activeElement as HTMLElement)?.blur?.()],
			[
				'live',
				() => {
					const k = pick(Object.keys(lives));
					const v = pick(lives[k]);
					if (!(k === 'keyboardNavigation' && v === 'none')) A.live({ [k]: v });
				}
			],
			...(on.tree
				? ([
						[
							'toggleNode',
							() => {
								const l = g().expansion.list();
								if (l.length) g().expansion.toggle((pick(l) as any).key);
							}
						]
					] as any)
				: []),
			...(on.transactions && !on.sections
				? ([
						[
							'push',
							() => {
								const its = A.get();
								const t: any = {};
								if (its.length) {
									t.update = [{ ...pick(its), total: int(900), country: pick(['AR', 'BR', null]) }];
									if (r() < 0.3) t.remove = [(pick(its) as any).id];
								}
								if (r() < 0.4) t.add = [make(r)];
								g().transactions.push(t);
								if (r() < 0.5) g().transactions.flush();
							}
						]
					] as any)
				: []),
			...(on.grouping
				? ([
						[
							'groupBy',
							() =>
								g().expansion.setGroupBy(
									pick([[], ['country'], ['done'], ['country', 'done'], ['done', 'country']])
								)
						],
						[
							'toggleGroup',
							() => {
								const l = g().expansion.list();
								if (l.length) g().expansion.toggle(pick(l as any[]).key);
							}
						],
						[
							'expandAll',
							() => (r() < 0.5 ? g().expansion.expandAll() : g().expansion.collapseAll())
						]
					] as any)
				: []),
			...(on.detail
				? ([
						[
							'detail',
							() => {
								const k = key();
								if (k !== undefined) g().details.toggle(k);
							}
						]
					] as any)
				: []),
			...(on.filtering
				? ([
						['quick', () => g().filtering.search(pick(['', '1', 'N1', 'AR', 'zzz']))],
						[
							'filter',
							() =>
								g().filtering.set(
									pick([
										undefined,
										{ field: 'total', op: '>', value: int(500) },
										{ field: 'country', op: 'in', value: ['AR', 'CL'] },
										{
											or: [
												{ field: 'done', op: '=', value: true },
												{ field: 'total', op: '<', value: 50 }
											]
										}
									] as any[])
								)
						]
					] as any)
				: []),
			...(on.sorting
				? ([
						[
							'sorts',
							() =>
								g().sorting.set(
									pick([
										[],
										[
											{ column: 'country', direction: 'ascending' },
											{ column: 'total', direction: 'descending' }
										],
										[{ column: 'done', direction: 'descending' }]
									] as any[])
								)
						]
					] as any)
				: []),
			...(on.menus
				? ([
						[
							'order',
							() =>
								g().menus.setOrder(
									g()
										.menus.order.slice()
										.sort(() => r() - 0.5)
								)
						],
						['pin', () => g().menus.pin(pick(known), pick(['left', 'right', null]))],
						['reset', () => r() < 0.3 && g().menus.reset()]
					] as any)
				: []),
			...(on.pagination
				? ([
						['page', () => g().pagination.setPage(1 + int(g().pagination.pageCount))],
						['size', () => g().pagination.setPageSize(pick([5, 25, 50, 'auto']))]
					] as any)
				: []),
			...(on.renaming
				? ([['rename', () => g().names.rename('total', pick(['Suma', '', 'Σ']))]] as any)
				: []),
			...(on.duplicating
				? ([
						[
							'copy',
							() => (r() < 0.7 ? g().copies.add(pick(['total', 'name'])) : g().copies.clear())
						]
					] as any)
				: []),
			...(on.calculating
				? ([
						[
							'calc',
							() =>
								g().calculated.list.length < 3
									? g().calculated.add({ header: 'Calc', expression: '[total] * 3' })
									: g().calculated.remove(g().calculated.list[0].id)
						]
					] as any)
				: []),
			...(on.showingValues
				? ([
						[
							'showAs',
							() =>
								g().shownValues.set(
									'total',
									pick([null, 'percentOfTotal', 'runningTotal'].map((t) => t) as any[])
								)
						]
					] as any)
				: []),
			...(on.finding
				? ([
						[
							'find',
							() => (r() < 0.7 ? g().finder.search(pick(['N1', 'AR', ''])) : g().finder.next())
						]
					] as any)
				: []),
			...(on.ranges
				? ([
						[
							'range',
							() => {
								const k1 = key(),
									k2 = key();
								if (k1 !== undefined && k2 !== undefined)
									g().ranges.select([
										{
											anchor: { key: k1, column: pick(cols()) },
											focus: { key: k2, column: pick(cols()) }
										}
									]);
							}
						],
						['erase', () => on.editing && r() < 0.3 && g().ranges.erase()],
						['fill', () => on.editing && g().ranges.fill(pick(['down', 'right']))]
					] as any)
				: []),
			...(on.editing
				? ([
						[
							'edit',
							async () => {
								const k = key();
								if (k === undefined) return;
								if (!g().edit.start(k, pick(['name', 'country', 'total', 'date']))) return;
								await frame();
								if (r() < 0.3) {
									g().edit.cancel();
									return;
								}
								const i = document.activeElement as HTMLInputElement;
								if (i?.tagName === 'INPUT' && i.type !== 'date') {
									i.value = String(int(999));
									i.dispatchEvent(new Event('input', { bubbles: true }));
								}
								await g().edit.commit();
							}
						],
						['undo', () => (r() < 0.6 ? g().edit.undo() : g().edit.redo())]
					] as any)
				: [])
		];
		errors.length = 0;
		const problems: string[] = [];
		for (let i = 0; i < STEPS && !problems.length; i++) {
			const [name, run] = pick(ops);
			log.push(name);
			try {
				await run();
			} catch (e: any) {
				problems.push(
					`threw in ${name}: ${e?.stack
						?.slice(0, 1400)
						.replace(/\(http[^)]*grid\//g, '(')
						.replace(/\n/g, ' < ')}`
				);
			}
			if (r() < 0.7) await settle();
			if (r() < 0.5) {
				await settle();
				rowNav = A.state().keyboardNavigation === 'row';
				problems.push(...check(root));
			}
			for (let q = errors.length; q--;)
				if (errors[q].includes('ResizeObserver')) errors.splice(q, 1);
			if (errors.length) problems.push(...errors);
		}
		await settle();
		await new Promise((ok) => setTimeout(ok, 230));
		if (!problems.length) rowNav = A.state().keyboardNavigation === 'row';
		problems.push(...check(root), ...errors);
		if (
			!problems.length &&
			!on.tree &&
			!on.sections &&
			!(on.grouping && g().expansion.groupBy.length) &&
			!(on.detail && g().details.keys.length) &&
			g().count
		) {
			const n = g().count,
				ids = g()
					.visibleColumns.filter(
						(c: any) =>
							c.kind !== 'selection' &&
							c.id !== 'hkg:drag' &&
							c.id !== '#' &&
							!String(c.id).startsWith('hkg')
					)
					.map((c: any) => c.id);
			const D = new Map(g().visibleColumns.map((c: any) => [c.id, c]));
			const T = (p: number, c: string) => g().textAt(p, D.get(c)) as string;
			if (on.ranges)
				for (let q = 0; q < 3; q++) {
					const a = int(n),
						b = int(n),
						c = int(ids.length),
						d = int(ids.length);
					g().ranges.select([
						{
							anchor: { key: g().keyAt(a), column: ids[c] },
							focus: { key: g().keyAt(b), column: ids[d] }
						}
					]);
					await settle();
					const rows = Array.from({ length: Math.abs(a - b) + 1 }, (_, i) => Math.min(a, b) + i),
						cs = ids.slice(Math.min(c, d), Math.max(c, d) + 1);
					const want = rows
							.map((p) => cs.map((c2: string) => T(p, c2)).join('\t'))
							.join('\n')
							.replace(/\n$/, ''),
						// An empty last line is written as `""`, so that a paste keeps it.
						got = g()
							.ranges.copy()
							.replace(/\r/g, '')
							.replace(/(^|\n)""$/, '$1')
							.replace(/\n$/, '');
					if (got.replace(/[ \u00a0\u202f]/g, ' ') !== want.replace(/[ \u00a0\u202f]/g, ' '))
						problems.push(
							`copy: ${JSON.stringify(got.slice(0, 160))} wanted ${JSON.stringify(want.slice(0, 160))}`
						);
					// A row of totals is not one more value of the sum.
					const nums = rows
							.filter((p) => !String(g().keyAt(p)).startsWith('hkg:'))
							.flatMap((p) => cs.map((c2: string) => g().valueAt(p, D.get(c2))))
							.filter((v: any) => typeof v === 'number') as number[],
						sum = g().ranges.summary;
					if (
						rows.length * cs.length > 1 &&
						!on.showingValues &&
						sum &&
						Math.abs((sum.sum ?? 0) - nums.reduce((x, y) => x + y, 0)) > 0.001
					)
						problems.push(
							`summary ${JSON.stringify(sum)} wanted ${nums.reduce((x, y) => x + y, 0)}`
						);
					if (on.editing && !on.rowSpanning) {
						const was = JSON.stringify(A.get());
						const res = await g().ranges.paste(g().ranges.copy({ values: 'raw' }));
						await res.saved;
						await settle();
						if (JSON.stringify(A.get()) !== was) {
							const now = A.get(),
								old = JSON.parse(was);
							const k = old.findIndex(
								(x: any, i: number) => JSON.stringify(x) !== JSON.stringify(now[i])
							);
							problems.push(
								`paste changed ${res.changed} ${JSON.stringify(old[k])} -> ${JSON.stringify(now[k])} cols ${cs}`
							);
						}
					}
					if (problems.length) break;
				}
			if (on.finding && !problems.length && !on.pagination) {
				g().finder.search('1');
				await new Promise((ok) => setTimeout(ok, 120));
				let want = 0;
				for (let p = 0; p < n; p++) for (const c of ids) want += T(p, c).split('1').length - 1;
				const spanned = on.rowSpanning;
				if (g().finder.count !== want && !spanned)
					problems.push(`find ${g().finder.count} wanted ${want}`);
				g().finder.clear();
			}
			if (on.exporting && !problems.length && !on.pagination) {
				const text = (await (await g().exports.csv({ download: false }))!.text())
					.replace(/^\ufeff/, '')
					.replace(/\r/g, '')
					.trimEnd()
					.split('\n');
				const extra = 1 + (on.headerGroups ? 1 : 0) + (on.rowPinning ? 1 : 0);
				if (text.length !== n + 1 && text.length !== n + extra && text.length !== n + 2)
					problems.push(`csv ${text.length} lines for ${n} rows: ${text.slice(0, 3).join(' / ')}`);
				const last = text[text.length - 1];
				const w = T(n - 1, ids[0]);
				if (w && !last.includes(w)) problems.push(`csv last ${last} wanted ${w}`);
			}
			problems.push(...errors);
		}
		// Changes of `transactions` do not sort again: the list from the application does.
		if (!problems.length && on.transactions && !on.sections) {
			A.set(g().transactions.rows());
			await settle();
		}
		// The same state from the start must look the same.
		if (
			!problems.length &&
			A.state().rowHeight !== 'auto' &&
			!(on.editing && g().edit.changes.length)
		) {
			(document.activeElement as HTMLElement | null)?.blur?.();
			const s = g();
			const e = el();
			await settle();
			const rowsNow = on.transactions && !on.sections ? g().transactions.rows() : A.get();
			const state: any = {
				...init0,
				__live: A.state(),
				defaultHiddenColumns: s.hiddenColumns,
				defaultColumnWidths: s.columnWidths,
				defaultSelectedKeys: s.selection
			};
			if (on.sorting) state.defaultSortDescriptors = s.sorting.descriptors;
			else state.defaultSortDescriptor = s.sort;
			if (on.tree) state.defaultExpanded = s.expansion.expanded;
			if (on.grouping) {
				state.defaultGroupBy = s.expansion.groupBy;
				state.defaultExpanded = s.expansion.expanded;
			}
			if (on.detail) state.defaultDetailKeys = s.details.keys;
			if (on.filtering) {
				state.defaultFilter = s.filtering.model;
				state.defaultQuickFilter = s.filtering.quick;
			}
			if (on.pagination) {
				state.defaultPageSize = s.pagination.pageSize;
				state.defaultPage = s.pagination.page;
			}
			if (on.renaming) state.defaultColumnNames = s.names.columns;
			if (on.duplicating) state.defaultColumnCopies = s.copies.list;
			if (on.calculating) state.defaultCalculatedColumns = s.calculated.list;
			if (on.showingValues) state.defaultShownValues = s.shownValues.all;
			if (on.finding) state.defaultFindText = s.finder.text;
			if (on.menus) {
				state.defaultColumnOrder = s.menus.order;
				state.defaultColumnPins = Object.fromEntries(
					s.columnLayout.map((c: any) => [c.id, c.pin ?? null])
				);
				for (const c of s.hiddenColumns) delete state.defaultColumnPins[c];
			}
			const at = [e.scrollTop, e.scrollLeft];
			e.scrollTop = 0;
			await settle();
			e.scrollTop = at[0];
			await settle();

			const b = render(
				Fixture as any,
				{ first: rowsNow, on, init: state, onready: () => undefined } as any
			);
			await settle();
			await new Promise((ok) => setTimeout(ok, 60));
			const f = (b.container as HTMLElement).querySelector<HTMLElement>(
				'[role=grid],[role=treegrid]'
			)!;
			f.scrollTop = at[0];
			f.scrollLeft = at[1];
			await settle();
			await settle();
			const one = sig(root),
				two = sig(b.container as HTMLElement);
			if (JSON.stringify(one) !== JSON.stringify(two)) {
				const d = one.findIndex((l, i) => l !== two[i]);
				problems.push(
					`DIFF (line ${d})\n  live:  ${one[d]}\n  fresh: ${two[d]}\n  head live ${one[0]}\n  head fresh ${two[0]}`
				);
			}
			b.unmount();
		}
		a.unmount();
		if (problems.length)
			console.error(
				`@@SEED ${seed} n=${first.length} on=${Object.keys(on)
					.filter((k) => on[k])
					.join()} ${JSON.stringify(init0)}\n@@ops ${log.join(' ')}\n@@${problems.slice(0, 4).join('\n@@')}`
			);
		expect(problems.length).toBe(0);
	});
