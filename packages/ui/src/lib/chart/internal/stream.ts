/**
 * The start and the end of each value of a stream graph. `values` has one list for each series,
 * with one value for each place. The first series is at the top.
 *
 * `center` puts the middle of each place at zero. `wiggle` moves each place, so that the layers
 * have the smallest slopes for their thickness. The middle of all of the places is then at zero.
 */
export function streamLayout(
	values: readonly (readonly number[])[],
	offset: 'center' | 'wiggle'
): [start: number, end: number][][] {
	const places = values[0]?.length ?? 0;
	const totals = Array.from({ length: places }, (_, j) => values.reduce((sum, v) => sum + v[j], 0));
	const bases = totals.map((total) => -total / 2);
	if (offset === 'wiggle') {
		for (let j = 0; j < places; j++) {
			if (!j) {
				bases[0] = 0;
				continue;
			}
			// The mean change of the middles of the layers, with the thickness as the weight.
			let [below, change] = [0, 0];
			for (let s = values.length - 1; s >= 0; s--) {
				const delta = values[s][j] - values[s][j - 1];
				change += (below + delta / 2) * values[s][j];
				below += delta;
			}
			bases[j] = bases[j - 1] - (totals[j] ? change / totals[j] : 0);
		}
		let [low, high] = [Infinity, -Infinity];
		bases.forEach((base, j) => {
			low = Math.min(low, base);
			high = Math.max(high, base + totals[j]);
		});
		const middle = (low + high) / 2;
		bases.forEach((base, j) => (bases[j] = base - middle));
	}
	// The last series is at the bottom, thus the next series of the keyboard is below.
	const ends = [...bases];
	const out: [number, number][][] = values.map(() => []);
	for (let s = values.length - 1; s >= 0; s--) {
		for (let j = 0; j < places; j++) {
			const start = ends[j];
			ends[j] += values[s][j];
			out[s][j] = [start, ends[j]];
		}
	}
	return out;
}
