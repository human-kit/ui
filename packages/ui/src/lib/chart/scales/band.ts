import type { ChartTick } from '../root/context.js';
import type { Scale, ScaleSettings } from './types.js';

/** A scale that divides the range into one band per category. */
export type BandScale = Scale & {
	readonly kind: 'band';
	/** The distance from the start of a band to the start of the next band, in pixels. */
	readonly step: number;
	readonly categories: readonly string[];
};

type Widths = ReadonlyMap<string, number> | undefined;

/** The space between two labels, in pixels. With less, they look like one label. */
const LABEL_SPACE = 4;

/** Whether the width of some label is not known. An empty label has no width. */
const isStale = (ticks: ChartTick[], widths: Widths, changed?: boolean) =>
	changed || ticks.some(({ label }) => label && !widths?.get(label));

/** The first item of each group of `size` items. */
const firsts = <T>(items: T[], size: number) => items.filter((_, i) => i % size === 0);

/**
 * Every tick, or every second one, and so on: the first set whose labels do not touch. Without the
 * width of some label it gives all of the ticks, thus the axis draws them and measures them.
 */
function thin(ticks: ChartTick[], widths: Widths) {
	let [shown, every] = [ticks, 1];
	const touches = ({ label, position }: ChartTick, i: number) => {
		const next = shown[i + 1];
		return (
			next &&
			(widths!.get(label)! + widths!.get(next.label)!) / 2 + LABEL_SPACE > next.position - position
		);
	};
	if (!isStale(ticks, widths)) while (shown.some(touches)) shown = firsts(ticks, ++every);
	return shown;
}

/**
 * Makes a band scale. The values are the indexes of `settings.categories`; the domain is not
 * used. `settings.padding` is the space between two bands, and half of it is at each end. The
 * default is 0.2.
 */
export function scaleBand(
	_domain: readonly [number, number],
	range: readonly [number, number],
	settings: ScaleSettings = { categories: [] }
): BandScale {
	const { categories, padding = 0.2 } = settings;
	const n = categories.length;
	const [r0, r1] = range;
	// A step holds a band and one padding: n bands, n - 1 paddings between, and half at each end.
	const step = (r1 - r0) / Math.max(1, n);
	const bandwidth = Math.abs(step) * (1 - padding);
	const scale = (index: number) => r0 + step * (index + 0.5);
	// The data table also asks for a category without a point, by its name: it is not on the scale.
	const name = (index: number | string) =>
		typeof index === 'string' ? index : (categories[index] ?? '');
	const domain: [number, number] = [0, Math.max(0, n - 1)];
	const indexes = categories.map((_, i) => i);
	return Object.assign(scale, {
		kind: 'band' as const,
		domain,
		range,
		bandwidth,
		step: Math.abs(step),
		categories,
		invert: (position: number) => Math.max(0, Math.min(n - 1, Math.floor((position - r0) / step))),
		// Each category is a tick. An axis with more categories than room shows every k-th one.
		ticks: (count = n) => firsts(indexes, Math.ceil(n / count)),
		tickFormat: () => name,
		valueFormat: () => name,
		nice: () => domain,
		thin,
		isStale
	});
}
