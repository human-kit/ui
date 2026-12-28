/** The new list of rows after the edits of `onEdit`. */
import type { Edit } from './edit.js';
import type { Key } from '../source.js';

const idOf = (row: unknown) => (row as { id?: Key } | null)?.id;

function changed<T>(row: T, changes: Partial<T>): T {
	const proto = Object.getPrototypeOf(row) as object | null;
	// A row of a class keeps its methods.
	return proto === Object.prototype || proto === null
		? { ...row, ...changes }
		: (Object.assign(Object.create(proto) as object, row, changes) as T);
}

/**
 * A new array with the changes of `edits`, in one pass over `items`. A row with no change is the same
 * object as before. It finds the row of an edit by the object, and then by `getKey`, which is `row.id`
 * when you give none. It does not look inside the rows of a tree.
 *
 * ```ts
 * onEdit={(edits) => (orders = applyEdits(orders, edits))}
 * ```
 */
export function applyEdits<T>(
	items: readonly T[],
	edits: readonly Edit<NoInfer<T>>[],
	getKey: (row: NoInfer<T>) => Key | undefined = idOf
): T[] {
	const next = items.slice();
	const left = new Map<T, Edit<T>>();
	for (const edit of edits) {
		const before = left.get(edit.row);
		left.set(
			edit.row,
			before ? { ...edit, changes: { ...before.changes, ...edit.changes } } : edit
		);
	}
	for (let i = 0; left.size && i < next.length; i++) {
		const edit = left.get(next[i]);
		if (!edit) continue;
		left.delete(next[i]);
		next[i] = changed(next[i], edit.changes);
	}
	if (left.size) {
		// The application made a new object for a row after the grid read it.
		const keys = new Map<Key, Partial<T>>();
		for (const edit of left.values()) keys.set(edit.key, edit.changes);
		for (let i = 0; keys.size && i < next.length; i++) {
			const key = getKey(next[i]);
			const changes = key === undefined ? undefined : keys.get(key);
			if (!changes) continue;
			keys.delete(key!);
			next[i] = changed(next[i], changes);
		}
	}
	return next;
}
