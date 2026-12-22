import type { Scale } from '../scales/types.js';
import { round } from './path.js';

/** A rectangle in the plot, in pixels. */
export type Rect = { x: number; y: number; width: number; height: number };

/** The `d` attribute of a rectangle. The radius of its corners is not more than half of a side. */
export function rectPath({ x, y, width, height }: Rect, radius = 0): string {
	const [left, top, w, h] = [round(x), round(y), round(width), round(height)];
	const r = round(Math.min(Math.max(radius, 0), w / 2, h / 2));
	if (!r) return `M${left},${top}h${w}v${h}h${-w}Z`;
	const corner = (dx: number, dy: number) => `a${r},${r} 0 0 1 ${dx},${dy}`;
	const [across, down] = [round(w - 2 * r), round(h - 2 * r)];
	return `M${round(left + r)},${top}h${across}${corner(r, r)}v${down}${corner(-r, r)}h${-across}${corner(-r, -r)}v${-down}${corner(r, -r)}Z`;
}

/** The squared distance from a position to a rectangle: 0 in it. */
export function rectDistance({ x, y, width, height }: Rect, px: number, py: number): number {
	const dx = Math.max(x - px, 0, px - x - width);
	const dy = Math.max(y - py, 0, py - y - height);
	return dx * dx + dy * dy;
}

/** The position of a value, or the edge of the plot for a value out of the domain. */
export function clampTo(scale: Scale, value: number): number {
	const [a, b] = scale.domain;
	return scale(Math.min(Math.max(value, Math.min(a, b)), Math.max(a, b)));
}
