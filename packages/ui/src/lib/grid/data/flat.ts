/** The flat list of a hierarchy, for a virtual list. */
export const GROUP_ENTRY = 0;
export const ROW_ENTRY = 1;
export const TOTAL_ENTRY = 2;

export type FlatList = {
	readonly length: number;
	/** `GROUP_ENTRY`, `ROW_ENTRY` or `TOTAL_ENTRY`. */
	readonly kind: Uint8Array;
	readonly depth: Uint16Array;
	/** The index of the row, or -1. */
	readonly row: Int32Array;
	/** The group of a group or total entry, or the group that holds a row. -1 is all rows. */
	readonly group: Int32Array;
	/** The position in this list of the group that holds the entry, or -1. */
	readonly parent: Int32Array;
};

export type TotalPosition = 'top' | 'bottom' | 'none';

/**
 * Which groups are open. A number opens that number of levels. `toggled` has the keys of the groups that
 * are opposite to `open`. The default opens all groups.
 */
export type Expansion = boolean | number | { open?: boolean | number; toggled?: Iterable<string> };

export function expansionTest(
	expansion: Expansion = true
): (key: string, depth: number) => boolean {
	const state = typeof expansion === 'object' ? expansion : { open: expansion };
	const open = state.open ?? true;
	const toggled = new Set(state.toggled);
	return (key, depth) =>
		(typeof open === 'number' ? depth < open : open) !== (toggled.size > 0 && toggled.has(key));
}

/** A new state in which the group of `key` changes between open and closed. */
export function toggleExpanded(
	expansion: Expansion | undefined,
	key: string
): { open: boolean | number; toggled: string[] } {
	const state = typeof expansion === 'object' ? expansion : { open: expansion };
	const toggled = new Set(state.toggled);
	if (!toggled.delete(key)) toggled.add(key);
	return { open: state.open ?? true, toggled: [...toggled] };
}

/** Writes a flat list into typed arrays of a known maximum size. */
export function flatWriter(capacity: number) {
	const kind = new Uint8Array(capacity);
	const depth = new Uint16Array(capacity);
	const row = new Int32Array(capacity);
	const group = new Int32Array(capacity);
	const parent = new Int32Array(capacity);
	let length = 0;
	return {
		push(k: number, d: number, r: number, g: number, p: number): number {
			kind[length] = k;
			depth[length] = d;
			row[length] = r;
			group[length] = g;
			parent[length] = p;
			return length++;
		},
		/** The data rows of one group. */
		rows(d: number, list: Uint32Array, g: number, p: number): void {
			const end = length + list.length;
			kind.fill(ROW_ENTRY, length, end);
			depth.fill(d, length, end);
			row.set(list, length);
			group.fill(g, length, end);
			parent.fill(p, length, end);
			length = end;
		},
		done: (): FlatList => ({
			length,
			kind: kind.subarray(0, length),
			depth: depth.subarray(0, length),
			row: row.subarray(0, length),
			group: group.subarray(0, length),
			parent: parent.subarray(0, length)
		})
	};
}
