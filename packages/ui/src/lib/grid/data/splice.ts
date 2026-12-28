/** Keeps arrays with one entry for each row in step with a change of the list of rows. */

/** Throws when positions are not in ascending order or are outside the list. */
export function checkPositions(positions: readonly number[], length: number): void {
	for (let i = 0; i < positions.length; i++) {
		if (positions[i] < (i ? positions[i - 1] + 1 : 0) || positions[i] >= length)
			throw new Error('The positions of a change must be in ascending order and in the list');
	}
}

/**
 * Removes the positions `removed` of the old list and opens the positions `added` of the new one. It works
 * in place when the array is large enough. The open positions keep old values.
 */
export function spliceRows(
	array: Int32Array<ArrayBuffer>,
	length: number,
	removed: readonly number[],
	added: readonly number[]
): Int32Array<ArrayBuffer> {
	let write = removed.length ? removed[0] : length;
	for (let i = 0; i < removed.length; i++) {
		const from = removed[i] + 1;
		const to = i + 1 < removed.length ? removed[i + 1] : length;
		array.copyWithin(write, from, to);
		write += to - from;
	}
	const size = length - removed.length + added.length;
	if (size > array.length) {
		const next = new Int32Array(Math.ceil(size * 1.25) + 16);
		next.set(array.subarray(0, length - removed.length));
		array = next;
	}
	// From the end, so that no value is written over before it moves.
	let end = size;
	for (let i = added.length - 1; i >= 0; i--) {
		array.copyWithin(added[i] + 1, added[i] - i, end - (i + 1));
		end = added[i];
	}
	return array;
}

/** The number of values of `sorted` that are below `value`. */
function below(sorted: readonly number[], value: number, shift: boolean): number {
	let low = 0;
	let high = sorted.length;
	while (low < high) {
		const mid = (low + high) >> 1;
		// With `shift`, an entry is the position among the rows that are not new.
		if (sorted[mid] - (shift ? mid : 0) <= value - (shift ? 0 : 1)) low = mid + 1;
		else high = mid;
	}
	return low;
}

/** The new position of a row that stays, from its old position. */
export function movedPosition(
	position: number,
	removed: readonly number[],
	added: readonly number[]
): number {
	const kept = position - below(removed, position, false);
	return kept + below(added, kept, true);
}
