// Statistics for benchmark samples. No dependency, no knowledge of what was measured.

const numbers = (values) => values.filter((v) => typeof v === 'number' && Number.isFinite(v));

export function median(values) {
	const sorted = numbers(values).sort((a, b) => a - b);
	if (!sorted.length) return null;
	const middle = Math.floor(sorted.length / 2);
	return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

// Ranks of the joined samples, doubled so that the midranks of ties stay integers.
function doubledRanks(values) {
	const order = values.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value);
	const ranks = new Array(values.length);
	for (let start = 0; start < order.length;) {
		let end = start;
		while (end + 1 < order.length && order[end + 1].value === order[start].value) end += 1;
		for (let i = start; i <= end; i += 1) ranks[order[i].index] = start + end + 2;
		start = end + 1;
	}
	return ranks;
}

/**
 * Two-sided Mann-Whitney U test, exact: the p-value counts every way of splitting the joined
 * samples into groups of these two sizes, so small samples and ties need no approximation.
 */
export function mannWhitney(a, b) {
	const x = numbers(a);
	const y = numbers(b);
	const n = x.length;
	const m = y.length;
	if (!n || !m) return { u: null, p: 1 };
	const ranks = doubledRanks([...x, ...y]);
	const rankSum = ranks.slice(0, n).reduce((sum, r) => sum + r, 0);
	const total = ranks.reduce((sum, r) => sum + r, 0);
	const mean = (total * n) / (n + m);

	// ways[k] maps a rank sum to the number of subsets of size k that have it.
	const ways = Array.from({ length: n + 1 }, () => new Map());
	ways[0].set(0, 1);
	for (const rank of ranks) {
		for (let k = n; k >= 1; k -= 1) {
			for (const [sum, count] of ways[k - 1]) {
				ways[k].set(sum + rank, (ways[k].get(sum + rank) ?? 0) + count);
			}
		}
	}
	const observed = Math.abs(rankSum - mean);
	let extreme = 0;
	let all = 0;
	for (const [sum, count] of ways[n]) {
		all += count;
		if (Math.abs(sum - mean) >= observed - 1e-9) extreme += count;
	}
	return { u: rankSum / 2 - (n * (n + 1)) / 2, p: Math.min(1, extreme / all) };
}
