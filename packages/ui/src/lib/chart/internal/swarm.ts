/**
 * The distance of each point from the middle of its band, thus no point goes over another one. A
 * point has `size` pixels, and `places` are the positions along the axis of the values, in order.
 *
 * Each point goes to the free place that is the nearest one to the middle. `half` is half of the
 * width of the band. A point without a free place in the band goes over other points.
 */
export function swarm(places: readonly number[], size: number, half: number): number[] {
	const reach = Math.max(0, half - size / 2);
	const out: number[] = [];
	/** The points with a place of their own that can still touch the next point. */
	const near: [along: number, across: number][] = [];
	places.forEach((along, i) => {
		while (near.length && along - near[0][0] >= size) near.shift();
		// Each near point takes a part of the band.
		const taken = near
			.map(([other, across]): [number, number] => {
				const space = Math.sqrt(size * size - (along - other) ** 2);
				return [across - space, across + space];
			})
			.sort((a, b) => a[0] - b[0]);
		let best = Infinity;
		const offer = (from: number, to: number) => {
			if (to < from - 1e-9) return;
			const at = Math.min(Math.max(0, from), to);
			// Two places at the same distance: the points go to the two sides in turn.
			const nearer = Math.abs(at) - Math.abs(best);
			if (nearer < -1e-9 || (nearer < 1e-9 && i % 2)) best = at;
		};
		let end = -reach;
		for (const [from, to] of taken) {
			offer(end, Math.min(from, reach));
			end = Math.max(end, to);
		}
		offer(end, reach);
		if (best < Infinity) near.push([along, best]);
		// The golden ratio puts the points without a place at regular distances in the band.
		else best = (((i * 0.618034) % 1) * 2 - 1) * reach;
		out.push(best);
	});
	return out;
}
