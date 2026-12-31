import { describe, expect, it } from 'vitest';
import { SYMBOLS, symbolPath } from './symbol.js';

/** The corners of a polygon: a start, and relative lines to the other corners. */
function corners(d: string): [number, number][] {
	let [x, y] = [0, 0];
	return [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [(x += +m[1]), (y += +m[2])]);
}

function polygonArea(points: [number, number][]): number {
	let sum = 0;
	points.forEach(([x, y], i) => {
		const [nx, ny] = points[(i + 1) % points.length];
		sum += x * ny - nx * y;
	});
	return Math.abs(sum) / 2;
}

const POLYGONS = SYMBOLS.filter((symbol) => symbol !== 'circle');

describe('symbolPath', () => {
	it('gives each polygon the same area', () => {
		for (const symbol of POLYGONS) {
			for (const area of [28.27, 100, 333]) {
				const error = polygonArea(corners(symbolPath(symbol, area))) / area - 1;
				expect(Math.abs(error), `${symbol} ${area}`).toBeLessThan(0.005);
			}
		}
	});

	it('makes a circle with the radius of the area', () => {
		expect(symbolPath('circle', Math.PI * 16)).toBe('M4,0a4,4 0 1 1 -8,0a4,4 0 1 1 8,0z');
	});

	it('puts the center of each shape at 0,0, with no drift from the steps between corners', () => {
		for (const symbol of POLYGONS) {
			for (const area of [28.27, 40, 50.27, 100]) {
				const xs = corners(symbolPath(symbol, area)).map(([x]) => x);
				expect(Math.min(...xs) + Math.max(...xs), `${symbol} ${area}`).toBeCloseTo(0, 5);
			}
		}
	});

	it('writes no number with an error in its last digits', () => {
		for (const symbol of SYMBOLS) {
			for (const area of [1, 28.27, 40, 100, 333]) {
				expect(symbolPath(symbol, area), `${symbol} ${area}`).not.toMatch(/\.\d{3}/);
			}
		}
	});

	it('is the same shape in the browser with its center in a different place', () => {
		const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
		const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
		svg.append(path);
		document.body.append(svg);
		for (const symbol of SYMBOLS) {
			const d = symbolPath(symbol, 100);
			path.setAttribute('d', d);
			const at0 = path.getBBox();
			path.setAttribute('d', `M10,20m${d.slice(1)}`);
			const moved = path.getBBox();
			expect(moved.x - at0.x, symbol).toBeCloseTo(10, 3);
			expect(moved.y - at0.y, symbol).toBeCloseTo(20, 3);
			expect(moved.width, symbol).toBeCloseTo(at0.width, 3);
			expect(moved.height, symbol).toBeCloseTo(at0.height, 3);
		}
		svg.remove();
	});
});
