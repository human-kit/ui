import { round } from './path.js';

type Position = readonly [number, number];

/** A smooth density on a grid of positions. The nodes are `cell` pixels apart, from 0,0. */
export type DensityGrid = {
	values: Float64Array;
	columns: number;
	rows: number;
	cell: number;
	width: number;
	height: number;
};

/** The value of the grid at a position, between the four nodes around it. */
export function densityAt(grid: DensityGrid, [x, y]: Position): number {
	const { values, columns, rows, cell } = grid;
	const [i, j] = [
		Math.min(Math.max(Math.floor(x / cell), 0), columns - 2),
		Math.min(Math.max(Math.floor(y / cell), 0), rows - 2)
	];
	const [s, t] = [x / cell - i, y / cell - j];
	const at = j * columns + i;
	return (
		(1 - t) * ((1 - s) * values[at] + s * values[at + 1]) +
		t * ((1 - s) * values[at + columns] + s * values[at + columns + 1])
	);
}

/** The bandwidth of an axis from the number of the positions and their spread. */
function autoBandwidth(positions: readonly Position[], axis: 0 | 1): number {
	const mean = positions.reduce((sum, p) => sum + p[axis], 0) / positions.length;
	const variance = positions.reduce((sum, p) => sum + (p[axis] - mean) ** 2, 0) / positions.length;
	return Math.sqrt(variance) * positions.length ** (-1 / 6);
}

/**
 * The density of the positions in a rectangle: the sum of one normal curve for each position. Each
 * position goes to the four nodes around it, and then the grid is blurred in one direction and in
 * the other one. Thus the time depends on the size of the grid, and not much on the positions.
 */
export function densityGrid(
	positions: readonly Position[],
	width: number,
	height: number,
	bandwidth?: number
): DensityGrid {
	const cell = Math.max(4, Math.max(width, height) / 160);
	const [columns, rows] = [width, height].map((size) => Math.max(2, Math.ceil(size / cell) + 1));
	const values = new Float64Array(columns * rows);
	const grid = { values, columns, rows, cell, width, height };
	for (const [x, y] of positions) {
		const [i, j] = [
			Math.min(Math.floor(x / cell), columns - 2),
			Math.min(Math.floor(y / cell), rows - 2)
		];
		const [s, t] = [x / cell - i, y / cell - j];
		const at = j * columns + i;
		values[at] += (1 - s) * (1 - t);
		values[at + 1] += s * (1 - t);
		values[at + columns] += (1 - s) * t;
		values[at + columns + 1] += s * t;
	}
	const line = new Float64Array(Math.max(columns, rows));
	for (const axis of [0, 1] as const) {
		// A curve that is narrower than the grid has no shape on it.
		const sigma = Math.max(bandwidth ?? autoBandwidth(positions, axis), cell * 1.5) / cell;
		const reach = Math.ceil(sigma * 3);
		const kernel = Array.from({ length: 2 * reach + 1 }, (_, k) =>
			Math.exp(-0.5 * ((k - reach) / sigma) ** 2)
		);
		const total = kernel.reduce((sum, k) => sum + k, 0);
		const [length, lines] = axis ? [rows, columns] : [columns, rows];
		const [step, next] = axis ? [columns, 1] : [1, columns];
		for (let l = 0; l < lines; l++) {
			for (let i = 0; i < length; i++) line[i] = values[l * next + i * step];
			for (let i = 0; i < length; i++) {
				let sum = 0;
				for (let k = Math.max(-reach, -i); k <= Math.min(reach, length - 1 - i); k++) {
					sum += line[i + k] * kernel[k + reach];
				}
				values[l * next + i * step] = sum / total;
			}
		}
	}
	return grid;
}

/**
 * The density of the edge of the smallest region with a share of the positions: that share of the
 * positions has this density or more.
 */
export function shareLevels(
	grid: DensityGrid,
	positions: readonly Position[],
	shares: readonly number[]
): number[] {
	const sorted = Float64Array.from(positions, (p) => densityAt(grid, p)).sort();
	return shares.map((share) => {
		const count = Math.min(Math.max(Math.ceil(share * sorted.length - 1e-9), 1), sorted.length);
		return sorted[sorted.length - count];
	});
}

/**
 * The closed lines around the nodes with a value of `level` or more. A line goes clockwise around
 * a hill, and the other way around a hole. A hill at the edge of the grid closes along the edge.
 */
export function contourRings(grid: DensityGrid, level: number): Position[][] {
	const { values, columns, rows, cell, width, height } = grid;
	// Out of the grid there is nothing, thus each line is closed.
	const value = (i: number, j: number) =>
		i < 0 || j < 0 || i >= columns || j >= rows ? -Infinity : values[j * columns + i];
	const stride = columns + 2;
	// Each edge of a cell has an id: twice the id of its first node, and 1 more when it goes down.
	const edge = (i: number, j: number, down: 0 | 1) => ((j + 1) * stride + i + 1) * 2 + down;
	const next = new Map<number, number>();
	for (let j = -1; j < rows; j++) {
		for (let i = -1; i < columns; i++) {
			const corners = [value(i, j), value(i + 1, j), value(i + 1, j + 1), value(i, j + 1)];
			const inside = corners.map((v) => v >= level);
			const edges = [edge(i, j, 0), edge(i + 1, j, 1), edge(i, j + 1, 0), edge(i, j, 1)];
			// Clockwise around the cell: the line starts where it leaves the region, and it ends where
			// it enters it again.
			const enters = [0, 1, 2, 3].filter((e) => !inside[e] && inside[(e + 1) % 4]);
			for (let e = 0; e < 4; e++) {
				if (!inside[e] || inside[(e + 1) % 4]) continue;
				let to = enters[0];
				if (enters.length > 1) {
					// Two opposite corners: the middle of the cell tells if they are one region.
					const joined = corners.reduce((sum, v) => sum + v, 0) / 4 >= level;
					to = (e + (joined ? 1 : 3)) % 4;
				}
				next.set(edges[e], edges[to]);
			}
		}
	}
	const position = (id: number): Position => {
		const [node, down] = [id >> 1, id & 1];
		const [i, j] = [(node % stride) - 1, Math.floor(node / stride) - 1];
		const [a, b] = [value(i, j), down ? value(i, j + 1) : value(i + 1, j)];
		const part = Number.isFinite(a) ? (Number.isFinite(b) ? (level - a) / (b - a || 1) : 0) : 1;
		const [x, y] = down ? [i, j + part] : [i + part, j];
		return [Math.min(Math.max(x * cell, 0), width), Math.min(Math.max(y * cell, 0), height)];
	};
	const rings: Position[][] = [];
	for (const [start] of next) {
		const ring: Position[] = [];
		let id: number | undefined = start;
		while (id !== undefined && next.has(id)) {
			ring.push(position(id));
			const to: number = next.get(id)!;
			next.delete(id);
			id = to;
		}
		if (ring.length > 2) rings.push(ring);
	}
	return rings;
}

/** The `d` attribute of the lines, from a corner of the plot. */
export function ringsPath(rings: readonly (readonly Position[])[], left = 0, top = 0): string {
	return rings
		.map((ring) => {
			let d = '';
			let last = '';
			for (const [x, y] of ring) {
				const at = `${round(x + left)},${round(y + top)}`;
				// Along the edge of the plot, two nodes can give one position.
				if (at !== last) d += (d ? 'L' : 'M') + at;
				last = at;
			}
			return `${d}Z`;
		})
		.join('');
}
