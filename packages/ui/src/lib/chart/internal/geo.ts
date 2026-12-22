import type { Projection } from '../projections/types.js';
import type { ChartGeoGeometry } from '../types.js';
import { circlePath } from './circle.js';
import { round } from './path.js';

type Position = [number, number];
type Ring = Position[];

export type Geometry = ChartGeoGeometry;

/** A region of a map: its lines on the plane of the projection, or in pixels. */
export type Region = {
	rings: Ring[];
	bounds: [left: number, top: number, right: number, bottom: number];
};

/** The largest part of a line without a position between its ends, in degrees. */
const STEP = 4;

/** The lines of the polygons of a geometry. The other types of geometry have no surface. */
function ringsOf(geometry: Geometry | null | undefined): Ring[] {
	switch (geometry?.type) {
		case 'Polygon':
			return geometry.coordinates as Ring[];
		case 'MultiPolygon':
			return (geometry.coordinates as Ring[][]).flat();
		case 'GeometryCollection':
			return (geometry.geometries ?? []).flatMap(ringsOf);
		default:
			return [];
	}
}

function boundsOf(rings: readonly Ring[]): Region['bounds'] {
	const out: Region['bounds'] = [Infinity, Infinity, -Infinity, -Infinity];
	for (const ring of rings) {
		for (const [x, y] of ring) {
			if (x < out[0]) out[0] = x;
			if (y < out[1]) out[1] = y;
			if (x > out[2]) out[2] = x;
			if (y > out[3]) out[3] = y;
		}
	}
	return out;
}

/** The region of a geometry on the plane, with y down. `null` when it has no surface. */
export function project(
	geometry: Geometry | null | undefined,
	projection: Projection
): Region | null {
	const rings = ringsOf(geometry)
		.map((ring) => {
			const out: Ring = [];
			ring.forEach(([longitude, latitude], i) => {
				// A straight line in degrees is often a curve on the map.
				const [fromX, fromY] = ring[i - 1] ?? [longitude, latitude];
				const [dx, dy] = [longitude - fromX, latitude - fromY];
				const parts = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / STEP));
				for (let part = 1; part <= parts; part++) {
					const [x, y] = projection(fromX + (dx * part) / parts, fromY + (dy * part) / parts);
					if (Number.isFinite(x + y)) out.push([x, -y]);
				}
			});
			return out;
		})
		.filter((ring) => ring.length > 2);
	return rings.length ? { rings, bounds: boundsOf(rings) } : null;
}

/** Puts the regions in a rectangle, as large as possible and in the middle. */
export function fit(
	regions: readonly Region[],
	[left, top, width, height]: readonly [number, number, number, number]
): Region[] {
	const bounds = boundsOf(
		regions.map(({ bounds: [x0, y0, x1, y1] }): Ring => [
			[x0, y0],
			[x1, y1]
		])
	);
	const [w, h] = [bounds[2] - bounds[0], bounds[3] - bounds[1]];
	const scale = Math.max(0, Math.min(w ? width / w : Infinity, h ? height / h : Infinity));
	const k = Number.isFinite(scale) ? scale : 0;
	const at = ([x, y]: readonly [number, number]): Position => [
		left + width / 2 + (x - (bounds[0] + bounds[2]) / 2) * k,
		top + height / 2 + (y - (bounds[1] + bounds[3]) / 2) * k
	];
	return regions.map(({ rings, bounds: [x0, y0, x1, y1] }) => ({
		rings: rings.map((ring) => ring.map(at)),
		bounds: [...at([x0, y0]), ...at([x1, y1])]
	}));
}

/** A region with a smaller width and height is a circle, or a user does not see it. */
const SMALL = 3;
const isSmall = ([x0, y0, x1, y1]: Region['bounds']) => x1 - x0 < SMALL && y1 - y0 < SMALL;

/**
 * The `d` attribute of a region. A position nearer than half a pixel to the last one is not in it:
 * a detailed map has many of them, and they do not change the picture.
 */
export function regionPath({ rings, bounds }: Region): string {
	if (isSmall(bounds)) {
		return circlePath((bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2, SMALL / 2);
	}
	let d = '';
	for (const ring of rings) {
		let part = '';
		let count = 0;
		let [lastX, lastY] = [Infinity, Infinity];
		for (const [x, y] of ring) {
			if (Math.abs(x - lastX) < 0.5 && Math.abs(y - lastY) < 0.5) continue;
			part += `${count++ ? 'L' : 'M'}${round(x)},${round(y)}`;
			[lastX, lastY] = [x, y];
		}
		// A ring that is one point or one line has no surface.
		if (count > 2) d += `${part}Z`;
	}
	return d || circlePath((bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2, SMALL / 2);
}

/** Whether a position is in a region. A small region also has the space around it. */
export function inRegion({ rings, bounds }: Region, px: number, py: number): boolean {
	const [x0, y0, x1, y1] = bounds;
	if (isSmall(bounds)) return Math.hypot(px - (x0 + x1) / 2, py - (y0 + y1) / 2) <= 6;
	if (px < x0 || px > x1 || py < y0 || py > y1) return false;
	let inside = false;
	for (const ring of rings) {
		let [ax, ay] = ring[ring.length - 1];
		for (const [bx, by] of ring) {
			if (ay > py !== by > py && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) inside = !inside;
			[ax, ay] = [bx, by];
		}
	}
	return inside;
}
