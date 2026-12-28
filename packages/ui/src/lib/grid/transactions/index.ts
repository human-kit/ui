/**
 * Changes of rows through the API of the grid, also thousands in each second. They wait for the next frame,
 * and the grid then writes only the rows that are on the screen. A grid without this module does not load
 * this file.
 */
import type { GridRow, Key, PluginHooks, PluginHost, Source } from '../core.js';
import { applyChanges } from '../data/changes.js';

export type GridTransaction<T = unknown> = {
	add?: readonly T[];
	/** New versions of rows that exist. The key tells which. */
	update?: readonly T[];
	/** The keys of rows to remove. */
	remove?: readonly Key[];
};

export type GridTransactionsApi<T = unknown> = {
	/** Puts changes in the queue. A later change of one row takes the place of an earlier one. */
	push(changes: GridTransaction<T>): void;
	/** Applies the queue now, and does not wait for the next frame. */
	flush(): void;
	/** The rows with all the applied changes, as a new array. */
	rows(): T[];
};

export type TransactionsOptions = {
	/** Sorts and filters again after updates. It costs more time: all the rows are read. */
	resort?: boolean;
};

/** Makes the module with options: `transactions={transactionsWith({ resort: true })}`. */
export function transactionsWith(own: TransactionsOptions) {
	return <T>(host: PluginHost<T>) => make(host, own);
}

export function transactions<T>(
	host: PluginHost<T>
): PluginHooks<T, { transactions: GridTransactionsApi<T> }> {
	return make(host, {});
}

function make<T>(
	host: PluginHost<T>,
	{ resort }: TransactionsOptions
): PluginHooks<T, { transactions: GridTransactionsApi<T> }> {
	let data: unknown;
	let base: Source<T> | undefined;
	/** The new versions of the rows, by their position in the items. */
	const over = new Map<number, T>();
	let positions: Map<Key, number> | undefined;
	const add: T[] = [];
	const update = new Map<Key, T>();
	const remove = new Set<Key>();
	let frame = 0;

	const keyOf = (row: T): Key => {
		const { getKey } = host.options();
		return getKey ? getKey(row, -1) : (row as { id: Key }).id;
	};
	const current = (i: number) => over.get(i) ?? (base!.row(i) as T);
	const rows = () => Array.from({ length: base?.length ?? 0 }, (_, i) => current(i));

	/** New rows, rows that go away, and totals of groups need the whole list again. */
	const whole = () =>
		!!add.length ||
		!!remove.size ||
		!!host.grid.expansion?.groupBy.length ||
		!!(host.options() as { parentKey?: string }).parentKey;
	/** The list that the application gave: a tree of nested rows has only its first level there. */
	const given = () => {
		const { data: list, getChildren } = host.options();
		if (!getChildren || !Array.isArray(list)) return rows() as T[];
		const changed = new Map([...over].map(([i, row]) => [base!.key(i), row]));
		return (list as readonly T[]).map((row) => changed.get(keyOf(row)) ?? row);
	};

	function flush() {
		cancelAnimationFrame(frame);
		frame = 0;
		if (!base || (!add.length && !update.size && !remove.size)) return;
		if (whole()) {
			const next = applyChanges(
				given() as T[],
				{ add, update: [...update.values()], remove: [...remove] },
				{ key: keyOf }
			).items as T[];
			add.length = 0;
			update.clear();
			remove.clear();
			host.grid.setData(next);
			return;
		}
		if (!positions) {
			positions = new Map();
			for (let i = 0; i < base.length; i++) positions.set(base.key(i), i);
		}
		const changed = new Set<number>();
		for (const [key, row] of update) {
			const i = positions.get(key);
			if (i === undefined) continue;
			over.set(i, row);
			changed.add(i);
		}
		update.clear();
		if (!changed.size) return;
		// A handle of `gridFor` hears it.
		host.root.dispatchEvent(new CustomEvent('hkg-rows', { detail: changed }));
		const options = host.options() as {
			filter?: unknown;
			quickFilter?: string;
			footer?: unknown;
			grandTotal?: string;
		};
		const totals = !!options.footer || (options.grandTotal ?? 'none') !== 'none';
		if (resort && (host.sort() || options.filter || options.quickFilter)) return host.reorder();
		// Only when a changed row is on the screen, or the grid shows a total.
		const shown = [...host.root.querySelectorAll('[data-grid-body]>.hkg-r')].some((row) =>
			changed.has((row as GridRow)._i)
		);
		if (shown || totals) host.grid.refresh();
	}
	const soon = () => {
		frame ||= requestAnimationFrame(flush);
	};

	return {
		source(source, items) {
			if (items !== data) {
				data = items;
				over.clear();
				positions = undefined;
			}
			base = source;
			return {
				get length() {
					return source.length;
				},
				row: (i) => over.get(i) ?? source.row(i),
				key: (i) => source.key(i),
				value: (i, field) => {
					const row = over.get(i);
					return row === undefined
						? source.value(i, field)
						: (row as Record<string, unknown>)[field];
				}
			};
		},
		api: {
			transactions: {
				push(changes) {
					for (const row of changes.add ?? []) add.push(row);
					for (const row of changes.update ?? []) update.set(keyOf(row), row);
					for (const key of changes.remove ?? []) {
						remove.add(key);
						update.delete(key);
					}
					soon();
				},
				flush,
				rows
			}
		},
		destroy() {
			cancelAnimationFrame(frame);
		}
	};
}
