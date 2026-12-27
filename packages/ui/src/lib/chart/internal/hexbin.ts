import { round } from './path.js';

/** A hexagon with one position or more in it. */
export type Hexagon = {
	/** The column and the row in the grid. The odd rows are half a hexagon to the right. */
	column: number;
	row: number;
	/** The center, in pixels. */
	x: number;
	y: number;
	/** The indexes of the positions in it, in the order of the input. */
	members: number[];
};

const SIDE = Math.sqrt(3);

/**
 * Puts each position in the hexagon with the nearest center. The hexagons have a corner at the
 * top, and `r` is the distance from the center to a corner. The grid starts at 0,0. The result is
 * in the order of the rows, and then of the columns. A position that is not finite is in none.
 */
export function hexagons(positions: readonly (readonly [number, number])[], r: number): Hexagon[] {
	const [dx, dy] = [r * SIDE, r * 1.5];
	const found = new Map<string, Hexagon>();
	positions.forEach(([x, y], index) => {
		if (!Number.isFinite(x + y)) return;
		// The nearest center is in one of the two rows around the position.
		let best: Hexagon | undefined;
		let nearest = Infinity;
		for (const row of [Math.floor(y / dy), Math.floor(y / dy) + 1]) {
			const shift = row % 2 ? 0.5 : 0;
			const column = Math.round(x / dx - shift);
			const [cx, cy] = [(column + shift) * dx, row * dy];
			const distance = (x - cx) ** 2 + (y - cy) ** 2;
			if (distance < nearest) {
				nearest = distance;
				best = { column, row, x: cx, y: cy, members: [] };
			}
		}
		const id = `${best!.column},${best!.row}`;
		const hexagon = found.get(id) ?? best!;
		hexagon.members.push(index);
		found.set(id, hexagon);
	});
	return [...found.values()].sort((a, b) => a.row - b.row || a.x - b.x);
}

/** The `d` attribute of a hexagon with a corner at the top. */
export function hexagonPath(x: number, y: number, r: number): string {
	const half = (r * SIDE) / 2;
	const corners = [
		[0, -r],
		[half, -r / 2],
		[half, r / 2],
		[0, r],
		[-half, r / 2],
		[-half, -r / 2]
	].map(([dx, dy]) => `${round(x + dx)},${round(y + dy)}`);
	return `M${corners.join('L')}Z`;
}

/** The squared distance from the center of a hexagon to a position out of it, or 0 in it. */
export function hexagonDistance(dx: number, dy: number, r: number): number {
	const [x, y] = [Math.abs(dx), Math.abs(dy)];
	// The hexagon is the space between three pairs of sides.
	const out = Math.max(x, x / 2 + (y * SIDE) / 2) - (r * SIDE) / 2;
	return Math.max(out, 0) ** 2;
}
