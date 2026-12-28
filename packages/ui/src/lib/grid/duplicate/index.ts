/**
 * Copies of columns that the user makes: `<Grid {duplicating}>`. A copy has its own id and the settings of
 * its column. The column option `duplicate: false` keeps a column without copies. A grid without this module
 * does not load this file.
 */
import type { ColumnDef, GridOptions, PluginHooks, PluginHost } from '../core.js';
import { arrangementOf } from '../columns/arrange.js';
import { forgetColumn } from '../columns/forget.js';
import { menuParts } from '../columns/menu-parts.js';
import type { ColumnCopy, CopyId } from '../user-columns.js';
import { en, es, type GridDuplicateMessages } from './messages.js';

export type { GridDuplicateMessages } from './messages.js';

/** The copies that the user made. It is `grid.copies`. */
export type GridCopyApi<I extends string = string> = {
	readonly list: ColumnCopy<I>[];
	/** Puts a copy after the column. The result is the id of the copy. */
	/** A copy of a copy is a copy of the first column. */
	add(column: I): CopyId<Exclude<I, `${string}~${number}`>> | undefined;
	remove(copy: CopyId<I>): void;
	/** Removes all the copies. */
	clear(): void;
};

type Options = {
	columnCopies?: readonly ColumnCopy[];
	defaultColumnCopies?: readonly ColumnCopy[];
	onColumnCopiesChange?: (copies: ColumnCopy[]) => void;
	duplicateMessages?: Partial<GridDuplicateMessages>;
};

function createDuplicating<T>(host: PluginHost<T>) {
	const o = () => host.options() as GridOptions<T> & Options;
	const arrangement = arrangementOf(host);
	const read = (list: readonly ColumnCopy[] | undefined): ColumnCopy[] =>
		(list ?? []).map(({ id, of }) => ({ id, of }));
	let copies = read(o().columnCopies ?? o().defaultColumnCopies);
	/** An id is not used two times. */
	const used = new Set<string>(copies.map((c) => c.id));

	const words = (): GridDuplicateMessages => ({
		...(o().locale?.toLowerCase().startsWith('es') ? es : en),
		...o().duplicateMessages
	});
	const columns = () => host.columns() as ColumnDef<T>[];
	const column = (id: string) => columns().find((c) => c.id === id);
	const nameOf = (c: ColumnDef<T>) => c.textValue ?? c.header ?? c.id;
	const redefine = () => host.grid.update({ columns: [...host.options().columns] });
	const server = () => !!(o().data as { fetchAll?: unknown }).fetchAll;
	const changed = () => o().onColumnCopiesChange?.(read(copies));

	function add(id: string): CopyId | undefined {
		const source = column(id);
		if (!source || source.kind === 'selection' || source.duplicate === false) return;
		// A copy of a copy is a copy of the column.
		const of = copies.find((c) => c.id === id)?.of ?? id;
		let n = 1;
		while (used.has(`${of}~${n}`)) n++;
		const copy: ColumnCopy = { id: `${of}~${n}`, of };
		used.add(copy.id);
		const width = host.grid.columnWidths.get(id);
		copies = [...copies, copy];
		redefine();
		if (width !== undefined) host.grid.setColumnWidth(copy.id as never, width as number);
		changed();
		host.say(words().duplicated(nameOf(source)));
		return copy.id;
	}
	function remove(id: string) {
		const copy = copies.find((c) => c.id === id);
		if (!copy) return;
		const c = column(id),
			name = c ? nameOf(c) : id;
		forgetColumn(host.grid as never, id);
		copies = copies.filter((x) => x !== copy);
		arrangement.beside.delete(id);
		redefine();
		changed();
		host.say(words().removed(name));
	}

	const api: GridCopyApi = {
		get list() {
			return read(copies);
		},
		add,
		remove,
		clear() {
			for (const c of [...copies]) remove(c.id);
		}
	};

	menuParts(host).push((id) => {
		const c = column(id);
		if (!c || c.kind === 'selection') return [];
		const copy = copies.some((x) => x.id === id);
		return [
			...(c.duplicate === false
				? []
				: [{ id: 'duplicate', label: words().duplicate, onAction: () => void add(id) }]),
			...(copy
				? [
						{
							id: 'remove-column',
							label: words().remove,
							onAction: () => {
								const of = copies.find((x) => x.id === id)?.of;
								remove(id);
								if (of) host.grid.focus(-1, of as never);
							}
						}
					]
				: [])
		];
	});

	const hooks: PluginHooks<T, { copies: GridCopyApi }> = {
		define(list) {
			if (!copies.length) return list;
			const out = [...list];
			// The column that the next copy of each column goes after.
			const last = new Map<string, string>();
			for (const { id, of } of copies) {
				const source = list.find((c) => c.id === of);
				if (!source) continue;
				const after = last.get(of) ?? of;
				last.set(of, id);
				const name = nameOf(source);
				const header = words().copyName(name, Number(id.slice(id.lastIndexOf('~') + 1)));
				arrangement.beside.set(id, after);
				out.splice(out.findIndex((c) => c.id === after) + 1, 0, {
					...source,
					id,
					accessorKey: source.accessor ? undefined : (source.accessorKey ?? source.id),
					header,
					textValue: header,
					rowHeader: false,
					rename: true,
					// A server does not know the id of a copy.
					...(server() && { sortable: false, filter: false })
				});
			}
			return out;
		},
		update(next) {
			const given = next as Options;
			if ('columnCopies' in given) {
				copies = read(given.columnCopies);
				for (const c of copies) used.add(c.id);
				queueMicrotask(redefine);
			}
			return undefined;
		},
		api: { copies: api },
		destroy() {}
	};
	return hooks;
}

/** The module of copies of columns for `<Grid {duplicating}>`. */
export const duplicating = <T>(host: PluginHost<T>): PluginHooks<T, { copies: GridCopyApi }> =>
	createDuplicating(host);
