import type { ChartContext } from '../root/context.js';

/** The place of a point: the index of its series, and its index in that series. */
export type Position = { series: number; index: number };

/**
 * The keys that move the focus: how many points each one moves in a series, and then how many series.
 */
const KEYS: Record<string, readonly [along: number, across: number]> = {
	ArrowRight: [1, 0],
	ArrowLeft: [-1, 0],
	ArrowDown: [0, 1],
	ArrowUp: [0, -1],
	PageDown: [10, 0],
	PageUp: [-10, 0],
	End: [Infinity, 0],
	Home: [-Infinity, 0]
};

/** A key with a modifier is for the browser: Alt and ArrowLeft goes to the page before. */
export const hasModifier = (event: KeyboardEvent) => event.ctrlKey || event.metaKey || event.altKey;

/** Whether a key press is for the chart, also when the focus cannot move. */
export const isNavigation = (event: KeyboardEvent) => !hasModifier(event) && event.key in KEYS;

/** Focuses the point with the id. In a shadow root, the document does not find its element. */
export const focusPoint = (ctx: ChartContext, id: string) =>
	(ctx.plotElement?.getElementById(id) as SVGElement | null | undefined)?.focus();

/** The position of a point: its value along the series, and its value across the series. */
export type Place = readonly [number, number];

/**
 * The point in `places` with the value along the series closest to `from`. When two have the
 * same distance, the value across the series breaks the tie. Returns its index, or -1 for an
 * empty list.
 */
function nearest(places: readonly Place[], from: Place): number {
	let best = -1;
	let distance = Infinity;
	let across = Infinity;
	places.forEach(([x, y], i) => {
		const d = Math.abs(x - from[0]);
		const a = Math.abs(y - from[1]);
		if (d < distance || (d === distance && a < across)) [best, distance, across] = [i, d, a];
	});
	return best;
}

/**
 * The position after a key press, or `null` when the key does not move the focus. `series`
 * holds the places of the points of each series, in the order of the keyboard.
 *
 * The keys do not wrap: at the end of a series, `ArrowRight` does nothing. On a mark with its
 * categories on the y axis, the vertical arrows move in the series. On a mark of parts of a whole, all
 * of the arrows do, because it has one series.
 */
export function move(
	series: ReadonlyArray<readonly Place[]>,
	from: Position,
	key: string,
	{ horizontal, share }: { horizontal?: boolean; share?: unknown } = {}
): Position | null {
	const points = series[from.series];
	if (!points?.length) return null;
	let [along, step] = KEYS[key] ?? [0, 0];
	if (share ? step : horizontal && key.startsWith('Arrow')) [along, step] = [step, along];
	if (step) {
		// Skip the series without points.
		for (let s = from.series + step; series[s]; s += step) {
			const index = nearest(series[s], points[from.index]);
			if (index >= 0) return { series: s, index };
		}
		return null;
	}
	const index = Math.max(0, Math.min(points.length - 1, from.index + along));
	return index === from.index ? null : { series: from.series, index };
}
