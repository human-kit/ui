/** A server for the tests of server rows: it keeps the rows in memory and answers after a delay. */
import { createFilter } from './data/filter.js';
import type { ServerGroups, ServerRequest, ServerRows } from './data/server.js';
import { compareValues } from './data/values.js';

export type Order = { id: number; name: string; country: string; year: number; amount: number };

export const orders = (n: number): Order[] =>
	Array.from({ length: n }, (_, i) => ({
		id: i + 1,
		name: `Order ${String(i + 1).padStart(4, '0')}`,
		country: ['Argentina', 'Brazil', 'Chile', 'Peru'][i % 4],
		year: 2020 + (i % 3),
		amount: (i * 37) % 1000
	}));

/** The name of a column of the pivot: the values of the pivot fields and the field of the value. */
const nameOf = (row: Order, pivot: readonly string[]) =>
	[...pivot.map((field) => String(row[field as keyof Order])), 'amount'].join('|');

export type FakeOptions = {
	/** Milliseconds, or a function of the number of the request. */
	delay?: number | ((n: number) => number);
	/** Gives an error for a request. */
	fail?: (request: ServerRequest, n: number) => boolean;
	/** The server does not know how many rows there are. */
	unknown?: boolean;
};

export function fakeServer(data: Order[], options: FakeOptions = {}) {
	const requests: ServerRequest[] = [];
	const aborted: number[] = [];
	const answer = (request: ServerRequest): ServerRows<Order> | ServerGroups => {
		let list = data;
		if (request.filter) {
			const test = createFilter([] as Order[], request.filter as never);
			list = list.filter((row) => test(row as never));
		}
		request.groupPath.forEach((value, i) => {
			const field = request.groupBy[i] as keyof Order;
			list = list.filter((row) => row[field] === value);
		});
		const sums = (rows: Order[]) =>
			Object.fromEntries(
				request.aggregates.map(({ field }) => [
					field,
					rows.reduce((n, row) => n + (row[field as keyof Order] as number), 0)
				])
			);
		// A pivot: one column for each value of the pivot fields, with the sum of the amount.
		const names = request.pivot.length
			? [...new Set(data.map((row) => nameOf(row, request.pivot)))].sort()
			: undefined;
		const pivoted = (rows: Order[]) =>
			Object.fromEntries(
				(names ?? []).map((name) => [
					name,
					rows.reduce((n, row) => n + (nameOf(row, request.pivot) === name ? row.amount : 0), 0)
				])
			);
		const values = (rows: Order[]) => ({ ...sums(rows), ...pivoted(rows) });
		if (request.groupPath.length < request.groupBy.length) {
			const field = request.groupBy[request.groupPath.length] as keyof Order;
			const found = new Map<string | number, Order[]>();
			for (const row of list) {
				const value = row[field];
				let rows = found.get(value);
				if (!rows) found.set(value, (rows = []));
				rows.push(row);
			}
			const sorted = [...found].sort((a, b) => compareValues(a[0], b[0]));
			return {
				groups: sorted
					.slice(request.start, request.end)
					.map(([value, rows]) => ({ value, count: rows.length, values: values(rows) })),
				total: sorted.length,
				aggregates: values(list),
				pivotColumns: names
			};
		}
		if (request.sort.length)
			list = list.slice().sort((a, b) => {
				for (const { field, direction } of request.sort) {
					const read = (row: Order) =>
						field.includes('|')
							? nameOf(row, request.pivot) === field
								? row.amount
								: 0
							: row[field as keyof Order];
					const by = compareValues(read(a), read(b));
					if (by) return direction === 'descending' ? -by : by;
				}
				return 0;
			});
		return {
			rows: list.slice(request.start, request.end).map((row) => ({ ...row, ...pivoted([row]) })),
			total: options.unknown ? undefined : list.length,
			aggregates: values(list),
			pivotColumns: names
		};
	};
	const load = (request: ServerRequest, signal: AbortSignal) => {
		const n = requests.push(request) - 1;
		const wait = typeof options.delay === 'function' ? options.delay(n) : (options.delay ?? 10);
		return new Promise<ServerRows<Order> | ServerGroups>((resolve, reject) => {
			const timer = setTimeout(() => {
				if (options.fail?.(request, n)) reject(new Error('The server failed'));
				else resolve(answer(request));
			}, wait);
			signal.addEventListener('abort', () => {
				clearTimeout(timer);
				aborted.push(n);
				reject(signal.reason);
			});
		});
	};
	return { load, requests, aborted, data };
}

export const parseOrder = (input: unknown) => input as Order;
