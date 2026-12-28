import { describe, expect, it } from 'vitest';
import { createFilter, type FilterModel } from './filter.js';
import { random } from './random.test.fixtures.js';
import {
	createServerSource,
	isServerGroup,
	type ServerGroups,
	type ServerRequest,
	type ServerRows
} from './server.js';

type Item = { id: number; country: string; city: string; n: number; made?: string };

const COUNTRIES = ['ar', 'br', 'cl'];
const CITIES = ['a', 'b', 'c', 'd'];
function data(seed: number, count: number): Item[] {
	const r = random(seed);
	return Array.from({ length: count }, (_, id) => ({
		id,
		country: r.pick(COUNTRIES),
		city: r.pick(CITIES),
		n: r.int(100)
	}));
}

/** What a server does with a request, without any cache. */
function answer(items: Item[], request: ServerRequest): ServerRows<Item> | ServerGroups {
	const passes = createFilter(items, request.filter as FilterModel<Item> | null);
	let rows = items.filter(passes);
	for (let d = 0; d < request.groupPath.length; d++)
		rows = rows.filter((row) => row[request.groupBy[d] as 'city'] === request.groupPath[d]);
	const field = request.groupBy[request.groupPath.length] as 'city' | undefined;
	if (field) {
		const groups = [...new Set(rows.map((row) => row[field]))].sort().map((value) => {
			const inside = rows.filter((row) => row[field] === value);
			const next = request.groupBy[request.groupPath.length + 1] as 'city' | undefined;
			return {
				value,
				count: next ? new Set(inside.map((row) => row[next])).size : inside.length,
				values: { n: inside.reduce((sum, row) => sum + row.n, 0) }
			};
		});
		return { groups: groups.slice(request.start, request.end), total: groups.length };
	}
	for (const { field, direction } of [...request.sort].reverse()) {
		const sign = direction === 'ascending' ? 1 : -1;
		rows = [...rows].sort((a, b) => sign * (Number(a[field as 'n']) - Number(b[field as 'n'])));
	}
	return { rows: rows.slice(request.start, request.end), total: rows.length };
}

type Call = {
	request: ServerRequest;
	signal: AbortSignal;
	resolve: (value: ServerRows<Item> | ServerGroups) => void;
	reject: (error: unknown) => void;
};

/** A server whose responses the test sends when it wants. */
function manual(items: Item[]) {
	const calls: Call[] = [];
	const load = (request: ServerRequest, signal: AbortSignal) =>
		new Promise<ServerRows<Item> | ServerGroups>((resolve, reject) => {
			calls.push({ request, signal, resolve, reject });
		});
	const reply = (call = calls[0]) => {
		calls.splice(calls.indexOf(call), 1);
		call.resolve(answer(items, call.request));
		return tick();
	};
	const fail = (call = calls[0]) => {
		calls.splice(calls.indexOf(call), 1);
		call.reject(new Error('down'));
		return tick();
	};
	const all = async () => {
		while (calls.length) await reply();
	};
	return { calls, load, reply, fail, all };
}
const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 1));

const starts = (calls: Call[]) => calls.map((c) => c.request.start);

describe('blocks', () => {
	const items = data(1, 1000);

	it('asks for the blocks of the view, one time each', async () => {
		const server = manual(items);
		const source = createServerSource({ load: server.load, blockSize: 100 });
		expect(source.length).toBe(100);
		expect(source.row(0)).toBeUndefined();
		expect(source.status(0)).toBe('loading');
		expect(source.total).toBeUndefined();
		source.view(0, 30);
		source.view(5, 35);
		expect(starts(server.calls)).toEqual([0]);
		await server.reply();
		expect(source.length).toBe(1000);
		expect(source.total).toBe(1000);
		expect(source.row(3)).toBe(items[3]);
		expect(source.key(3)).toBe(3);
		expect(source.value(3, 'city')).toBe(items[3].city);
		expect(source.status(3)).toBe('loaded');
		expect(source.status(150)).toBe('empty');
		expect(source.key(150)).not.toBe(150);
		source.view(190, 230);
		expect(starts(server.calls)).toEqual([100, 200]);
		expect(source.loading).toBe(true);
		await server.all();
		expect(source.loading).toBe(false);
		expect(source.value(210, 'n')).toBe(items[210].n);
	});

	it('stops the requests that are not in view', async () => {
		const server = manual(items);
		const source = createServerSource({ load: server.load, blockSize: 10 });
		await server.all();
		source.view(100, 120);
		source.view(500, 510);
		expect(server.calls.map((c) => c.signal.aborted)).toEqual([true, true, false]);
		await server.reply(server.calls[2]);
		await server.all();
		expect(source.row(105)).toBeUndefined();
		expect(source.row(505)).toBe(items[505]);
		source.view(100, 110);
		expect(starts(server.calls)).toEqual([100]);
		source.destroy();
		expect(server.calls[0].signal.aborted).toBe(true);
	});

	it('keeps the last blocks and the blocks in view', async () => {
		const server = manual(items);
		const source = createServerSource({ load: server.load, blockSize: 10, maxBlocks: 3 });
		for (const from of [0, 10, 20, 30, 40]) {
			source.view(from, from + 10);
			await server.all();
		}
		expect([5, 15, 25, 35, 45].map((i) => source.row(i)?.id)).toEqual([
			undefined,
			undefined,
			25,
			35,
			45
		]);
		source.view(0, 60);
		await server.all();
		expect(Array.from({ length: 60 }, (_, i) => source.row(i)?.id)).toEqual(
			items.slice(0, 60).map((x) => x.id)
		);
	});

	it('finds the end without a total', async () => {
		const source = createServerSource({
			blockSize: 10,
			load: async (request: ServerRequest) => ({
				rows: items.slice(0, 25).slice(request.start, request.end)
			})
		});
		await tick();
		expect([source.length, source.total]).toEqual([20, undefined]);
		source.view(10, 20);
		await tick();
		expect([source.length, source.total]).toEqual([30, undefined]);
		source.view(20, 30);
		await tick();
		expect([source.length, source.total]).toEqual([25, 25]);
	});

	it('tries again with a longer wait, and then gives the error', async () => {
		const server = manual(items);
		const waits: number[] = [];
		const errors: unknown[] = [];
		const source = createServerSource({
			load: server.load,
			retries: 2,
			retryDelay: (attempt) => {
				waits.push(attempt);
				return 1;
			},
			onError: (error) => errors.push(error)
		});
		for (let i = 0; i < 3; i++) {
			await server.fail();
			await tick();
		}
		expect(waits).toEqual([1, 2]);
		expect(errors).toHaveLength(1);
		expect(server.calls).toHaveLength(0);
		expect(source.status(0)).toBe('error');
		expect(source.error(0)).toBeInstanceOf(Error);
		source.view(0, 10);
		expect(server.calls).toHaveLength(0);
		source.retry();
		await server.reply();
		expect(source.status(0)).toBe('loaded');
	});

	it('does not show the response of an old query', async () => {
		const server = manual(items);
		const source = createServerSource({ load: server.load, blockSize: 10 });
		source.view(0, 10);
		const [old] = server.calls;
		source.setQuery({ sort: [{ field: 'n', direction: 'descending' }] });
		expect(old.signal.aborted).toBe(true);
		// The server does not know about the abort.
		await server.reply(old);
		expect(source.row(0)).toBeUndefined();
		await server.reply();
		expect(source.value(0, 'n')).toBe(Math.max(...items.map((x) => x.n)));
		source.setQuery({ filter: { field: 'n', op: '<', value: 0 } });
		// The old total stays until the new one comes.
		expect(source.length).toBe(1000);
		expect(source.row(0)).toBeUndefined();
		await server.all();
		expect(source.length).toBe(0);
		source.setQuery(source.query);
		expect(server.calls).toHaveLength(0);
	});

	it('loads one block again and keeps its rows until then', async () => {
		const local = data(2, 50);
		const server = manual(local);
		const source = createServerSource({ load: server.load, blockSize: 10 });
		source.view(0, 25);
		await server.all();
		local[15] = { ...local[15], n: -1 };
		source.refresh(15);
		expect(starts(server.calls)).toEqual([10]);
		expect(source.value(15, 'n')).not.toBe(-1);
		await server.reply();
		expect(source.value(15, 'n')).toBe(-1);
		source.refresh();
		expect(starts(server.calls)).toEqual([0, 10, 20]);
	});

	it('takes changes of rows without a request', async () => {
		const local = data(3, 40);
		const server = manual(local);
		const source = createServerSource({ load: server.load, blockSize: 10 });
		let changes = 0;
		source.subscribe(() => changes++);
		source.view(0, 20);
		await server.all();
		const before = source.snapshot();
		source.refresh(0);
		const [old] = server.calls;
		expect(source.apply({ update: [{ ...local[0], n: 500 }], remove: [999] })).toEqual({
			missing: [999]
		});
		expect(old.signal.aborted).toBe(true);
		expect(source.value(0, 'n')).toBe(500);
		expect(before.value(0, 'n')).toBe(500);
		server.calls.length = 0;

		local.splice(3, 1);
		source.apply({ remove: [3] });
		expect(source.length).toBe(39);
		expect(source.key(3)).toBe(4);
		await server.all();
		expect(Array.from({ length: 20 }, (_, i) => source.key(i))).toEqual(
			local.slice(0, 20).map((x) => x.id)
		);

		const row = { id: 77, country: 'ar', city: 'a', n: 1 };
		local.splice(2, 0, row);
		source.apply({ add: [row], at: 2 });
		expect(source.length).toBe(40);
		expect(source.row(2)).toBe(row);
		await server.all();
		expect(Array.from({ length: 20 }, (_, i) => source.key(i))).toEqual(
			local.slice(0, 20).map((x) => x.id)
		);
		await tick();
		expect(changes).toBeGreaterThan(2);
	});

	it('makes rows with `row`, and fails for a wrong response', async () => {
		const errors: unknown[] = [];
		const source = createServerSource({
			row: (input) => {
				if (typeof input !== 'string') throw new Error('not a row');
				return { id: input, length: input.length };
			},
			load: async (request) => ({ rows: request.sort.length ? [1] : ['ab', 'c'] }),
			onError: (error) => errors.push(error)
		});
		await tick();
		expect(source.row(0)).toEqual({ id: 'ab', length: 2 });
		expect(source.length).toBe(2);
		source.setQuery({ sort: [{ field: 'length' }] });
		await tick();
		expect(source.status(0)).toBe('error');
		expect(errors).toHaveLength(1);
		const wrong = createServerSource({
			load: async () => ({ groups: [] }),
			onError: (error) => errors.push(error)
		});
		await tick();
		expect(wrong.status(0)).toBe('error');
	});
});

/** The flat list that the source must show when all blocks are loaded. */
function flat(items: Item[], query: ServerRequest, expanded: Set<string>): unknown[] {
	const out: unknown[] = [];
	const visit = (path: (string | number | boolean | null)[]) => {
		const result = answer(items, { ...query, groupPath: path, start: 0, end: 1e9 });
		if (result.rows) return out.push(...result.rows.map((row) => row.id));
		for (const group of result.groups) {
			const inside = [...path, group.value];
			const key = JSON.stringify([query.groupBy.slice(0, inside.length), inside]);
			out.push(key);
			if (expanded.has(key)) visit(inside);
		}
	};
	visit([]);
	return out;
}

describe('groups', () => {
	const items = data(4, 200);

	it('loads the inside of a group when it opens', async () => {
		const server = manual(items);
		const source = createServerSource({
			load: server.load,
			groups: true,
			query: { groupBy: ['country', 'city'], aggregates: { n: 'sum' } },
			blockSize: 50
		});
		await server.all();
		expect(source.length).toBe(3);
		const first = source.row(0);
		if (!isServerGroup(first)) throw new Error('not a group');
		expect([first.field, first.value, first.depth, first.expanded]).toEqual([
			'country',
			'ar',
			0,
			false
		]);
		expect(source.value(0, 'country')).toBe('ar');
		expect(source.value(0, 'n')).toBe(first.values.n);
		source.view(0, 10);
		source.toggle(0);
		expect(server.calls.at(-1)!.request.groupPath).toEqual(['ar']);
		expect(source.length).toBe(4);
		await server.all();
		expect(source.length).toBe(3 + first.count!);
		source.toggle(1);
		await server.all();
		source.view(0, source.length);
		await server.all();
		const keys = () => Array.from({ length: source.length }, (_, i) => source.key(i));
		const shown = flat(items, { ...server.calls[0]?.request, ...requestOf() }, new Set());
		expect(shown).toHaveLength(3);
		expect(keys()).toEqual(flat(items, requestOf(), new Set(source.expandedKeys)));
		const saved = source.expandedKeys;
		source.toggle(0);
		expect(source.length).toBe(3);
		source.toggle(0);
		expect(keys()).toEqual(flat(items, requestOf(), new Set(saved)));
		// The open groups stay open after a new query.
		source.setQuery({ groupBy: ['country', 'city'], sort: [{ field: 'n' }] });
		for (let i = 0; i < 4; i++) {
			source.view(0, source.length);
			await server.all();
		}
		const sorted: ServerRequest = {
			...requestOf(),
			sort: [{ field: 'n', direction: 'ascending' }]
		};
		expect(keys()).toEqual(flat(items, sorted, new Set(saved)));
		source.setExpandedKeys([]);
		expect(source.length).toBe(3);
		source.setExpandedKeys(saved);
		expect(keys()).toEqual(flat(items, sorted, new Set(saved)));

		function requestOf(): ServerRequest {
			return {
				start: 0,
				end: 50,
				filter: null,
				sort: [],
				groupBy: ['country', 'city'],
				groupPath: [],
				aggregates: [],
				pivot: []
			};
		}
	});
});

describe('random responses', () => {
	it('never shows an old query, and ends equal to the server', async () => {
		let deep = 0;
		for (let seed = 1; seed <= 30; seed++) {
			const r = random(seed);
			const items = data(seed, 20 + r.int(120));
			const calls: Call[] = [];
			const grouped = seed % 2 === 0;
			let written = '';
			const source = createServerSource({
				// Each row has the query that made it.
				load: (request: ServerRequest, signal: AbortSignal) =>
					new Promise<ServerRows<Item> | ServerGroups>((resolve, reject) => {
						calls.push({ request, signal, resolve, reject });
					}),
				groups: grouped,
				blockSize: 1 + r.int(9),
				maxBlocks: 1 + r.int(5),
				retries: r.int(3),
				retryDelay: () => 0
			});
			const queryText = (q: ServerRequest) => JSON.stringify([q.filter, q.sort, q.groupBy]);
			written = queryText(calls[0].request);
			let limit = 1000;
			const respond = async (failures: number) => {
				const call = calls.splice(r.int(calls.length), 1)[0];
				if (r.chance(failures)) call.reject(new Error('down'));
				else {
					const result = answer(items, call.request);
					const made = queryText(call.request);
					call.resolve(
						result.rows ? { ...result, rows: result.rows.map((row) => ({ ...row, made })) } : result
					);
				}
				await tick();
			};
			const check = () => {
				for (let i = 0; i < Math.min(source.length, 400); i++) {
					const row = source.row(i);
					if (row && !isServerGroup(row)) expect(row.made).toBe(written);
				}
			};
			for (let step = 0; step < 60; step++) {
				const action = r.int(10);
				if (action < 4 && calls.length) await respond(0.25);
				else if (action < 6) {
					const from = r.int(source.length + 5);
					source.view(from, from + 1 + r.int(20));
				} else if (action === 6) {
					const sort = r.chance(0.5)
						? [{ field: 'n' as const, direction: r.pick(['ascending', 'descending'] as const) }]
						: [];
					limit = r.chance(0.5) ? 1000 : r.int(100);
					const filter = { field: 'n' as const, op: '<' as const, value: limit };
					const groupBy = grouped ? r.pick([['country'], ['country', 'city'], []] as const) : [];
					source.setQuery(
						grouped ? { sort, filter, groupBy: [...groupBy] } : ({ sort, filter } as never)
					);
					written = JSON.stringify([filter, sort, grouped ? groupBy : []]);
				} else if (action === 7)
					source.refresh(r.chance(0.5) ? r.int(source.length + 1) : undefined);
				else if (action >= 8 && grouped) {
					const groups = Array.from({ length: Math.min(source.length, 400) }, (_, i) => i).filter(
						(i) => isServerGroup(source.row(i))
					);
					if (groups.length) source.toggle(r.pick(groups));
				} else source.retry();
				check();
			}
			// All that is left gets an answer, and then the whole list is in view.
			for (let round = 0; round < 500; round++) {
				source.retry();
				source.view(0, source.length);
				if (!calls.length) break;
				while (calls.length) await respond(0);
				check();
			}
			source.refresh();
			while (calls.length) await respond(0);
			source.view(0, source.length);
			while (calls.length) await respond(0);
			const request: ServerRequest = {
				start: 0,
				end: 1e9,
				aggregates: [],
				pivot: [],
				groupPath: [],
				filter: (source.query.filter ?? null) as ServerRequest['filter'],
				sort: (source.query.sort ?? []) as ServerRequest['sort'],
				groupBy: [...((source.query as { groupBy?: string[] }).groupBy ?? [])]
			};
			const found = Array.from({ length: source.length }, (_, i) => {
				const row = source.row(i);
				return isServerGroup(row) ? row.key : row?.id;
			});
			expect(found, `seed ${seed}`).toEqual(flat(items, request, new Set(source.expandedKeys)));
			if (request.groupBy.length && source.expandedKeys.length) deep++;
		}
		// The runs did open groups.
		expect(deep).toBeGreaterThan(3);
	});
});
