import type { ChartContext } from '../root/context.js';
import { round } from './path.js';

/** The largest circle in the plot, with `space` around it for labels: its center and its radius. */
export function plotCircle(ctx: ChartContext, space = 0): { cx: number; cy: number; r: number } {
	const { left, right, top, bottom } = ctx.margin;
	const size = Math.min(ctx.width - left - right, ctx.height - top - bottom);
	return {
		cx: (left + ctx.width - right) / 2,
		cy: (top + ctx.height - bottom) / 2,
		r: Math.max(0, size / 2 - space)
	};
}

/**
 * Makes a circle smaller while a name around it goes out of the SVG. A name is `gap` after the
 * circle at its angle from the top: it starts or ends there at a side. Less than `centred` pixels
 * from the middle, at the top and at the bottom, it has its middle there. The circle keeps half of
 * its radius: `fits` says which names have room.
 */
export function namedCircle(
	circle: { cx: number; cy: number; r: number },
	width: number,
	gap: number,
	angles: readonly number[],
	widths: readonly number[],
	centred = 1
) {
	const half = Math.min(circle.cx, width - circle.cx);
	const names = angles.map((angle, i) => {
		const side = Math.abs(Math.sin(angle));
		// Half of a centred name goes to each side.
		const middle = side * (circle.r + gap) < centred;
		return [side, (widths[i] ?? 0) / (middle ? 2 : 1), +middle];
	});
	// A name at the top or at the bottom does not limit the radius, and neither does no name.
	const most = names.map(([side, reach, middle]) =>
		middle || !reach ? circle.r : (half - reach) / side - gap
	);
	const r = Math.max(circle.r / 2, Math.min(circle.r, ...most));
	const fits = names.map(([side, reach]) => (r + gap) * side + reach <= half + 0.5);
	return { cx: circle.cx, cy: circle.cy, r, fits };
}

/** The `d` attribute of a circle. */
export function circlePath(x: number, y: number, radius: number): string {
	const r = round(Math.max(radius, 0));
	return `M${round(x - r)},${round(y)}a${r},${r} 0 1 0 ${2 * r},0a${r},${r} 0 1 0 ${-2 * r},0Z`;
}

/** The place of a value between the two ends of a domain, from 0 to 1. */
export function fraction([a, b]: readonly [number, number], value: number): number {
	return b === a ? 0 : Math.min(Math.max((value - a) / (b - a), 0), 1);
}
