/**
 * The number of cells of each value, in proportion. The sum is the number of cells: the values with
 * the largest rests get the cells that are left.
 *
 * A small value has one cell, thus no part of the whole is invisible. With many small values this
 * makes the others too small, thus then the smallest values have no cell.
 */
export function cellCounts(values: readonly number[], cells: number): number[] {
	// The largest value scales the others first, thus the sum of huge values does not overflow.
	const largest = values.reduce((most, value) => Math.max(most, value), 0);
	if (!largest) return values.map(() => 0);
	const parts = values.map((value) => value / largest);
	const total = parts.reduce((sum, part) => sum + part, 0);
	const exact = parts.map((part) => (part / total) * cells);
	const order = values.map((_, i) => i).filter((i) => parts[i]);
	// The cells that the small values take from the others, when each one has a cell.
	const taken = order.reduce((sum, i) => sum + Math.max(0, 1 - exact[i]), 0);
	const least = order.length > cells || taken > cells * 0.05 ? 0 : 1;
	const counts = exact.map((value, i) =>
		parts[i] ? Math.max(least, Math.floor(value + 1e-9)) : 0
	);
	let rest = cells - counts.reduce((sum, count) => sum + count, 0);
	// The values that lost the most by the round down come first.
	order.sort((a, b) => exact[b] - counts[b] - (exact[a] - counts[a]) || a - b);
	for (let i = 0; rest > 0; i = (i + 1) % order.length, rest--) counts[order[i]]++;
	// The first cell of a small value comes from the value with the most cells above its part.
	for (; rest < 0; rest++) {
		const from = order.reduce((best, i) =>
			counts[i] > 1 && (counts[best] <= 1 || counts[i] - exact[i] > counts[best] - exact[best])
				? i
				: best
		);
		counts[from]--;
	}
	return counts;
}
