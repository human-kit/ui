import { read, type Channel } from '../internal/channel.js';
import { extent } from '../scales/color.js';
import { quantile } from './quartiles.js';

/** The settings of `density`. */
export type DensityOptions<T> = {
	/** The channel of the value of a row. A row without a finite value is not used. */
	value: Channel<T, number>;
	/** The channel of the group of a row. Each group makes one curve. */
	by?: Channel<T, string>;
	/**
	 * How far a value changes the curve around it, in the unit of the values. A large value makes a
	 * smooth curve. Without it, each group gets one from its number of values and their spread.
	 */
	bandwidth?: number;
	/** The number of positions of each curve. The default is 64. */
	count?: number;
	/** The first and the last position. Without it, the curves go to zero at the two ends. */
	domain?: readonly [number, number];
};

/** A position of a density curve. */
export type DensityPoint = {
	/** The name of the group. It is empty without the `by` channel. */
	group: string;
	/** The position, in the unit of the values. */
	value: number;
	/** The density. The area below the curve of a group is 1. */
	density: number;
};

/** The usual rule for a bandwidth: it is robust, because it uses the spread without the outliers. */
function defaultBandwidth(sorted: number[]): number {
	const n = sorted.length;
	const mean = sorted.reduce((sum, v) => sum + v / n, 0);
	const deviation = Math.sqrt(sorted.reduce((sum, v) => sum + (v - mean) ** 2 / n, 0));
	const spread = (quantile(sorted, 0.75) - quantile(sorted, 0.25)) / 1.34;
	const scale = Math.min(deviation, spread || deviation);
	// Equal values have no spread: use a small part of the value, thus the curve is a narrow hill.
	return (scale || Math.abs(sorted[0]) * 0.05 || 1) * 0.9 * n ** -0.2;
}

/**
 * Makes a curve that shows how the values of each group spread: high where many values are near.
 * All of the curves have the same positions, thus an area mark can show them on one scale.
 */
export function density<T>(rows: readonly T[], options: DensityOptions<T>): DensityPoint[] {
	const { value, by, domain } = options;
	const count = Math.max(2, Math.floor(options.count ?? 64));
	const groups = new Map<string, number[]>();
	rows.forEach((row, index) => {
		const v = read(value, row, index);
		const group = by ? read(by, row, index) : '';
		if (typeof v !== 'number' || !Number.isFinite(v) || group == null) return;
		const values = groups.get(String(group));
		if (values) values.push(v);
		else groups.set(String(group), [v]);
	});
	if (!groups.size) return [];
	const curves = [...groups].map(([group, values]) => {
		values.sort((a, b) => a - b);
		const given = options.bandwidth;
		return { group, values, h: given && given > 0 ? given : defaultBandwidth(values) };
	});
	const [min, max] =
		domain ??
		extent(
			curves.flatMap(({ values, h }) => [values[0] - 3 * h, values[values.length - 1] + 3 * h])
		);
	return curves.flatMap(({ group, values, h }) => {
		const k = 1 / (values.length * h * Math.sqrt(2 * Math.PI));
		return Array.from({ length: count }, (_, i) => {
			const at = min + ((max - min) * i) / (count - 1);
			let sum = 0;
			for (const v of values) sum += Math.exp(-0.5 * ((at - v) / h) ** 2);
			return { group, value: at, density: sum * k };
		});
	});
}
