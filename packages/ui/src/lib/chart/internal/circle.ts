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

/** The `d` attribute of a circle. */
export function circlePath(x: number, y: number, radius: number): string {
	const r = round(Math.max(radius, 0));
	return `M${round(x - r)},${round(y)}a${r},${r} 0 1 0 ${2 * r},0a${r},${r} 0 1 0 ${-2 * r},0Z`;
}

/** The place of a value between the two ends of a domain, from 0 to 1. */
export function fraction([a, b]: readonly [number, number], value: number): number {
	return b === a ? 0 : Math.min(Math.max((value - a) / (b - a), 0), 1);
}
