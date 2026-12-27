import { scaleLinear } from './linear.js';
import type { Scale, ScaleType } from './types.js';

/** A scale that maps the power of a number to a position in proportion. */
export type PowerScale = Scale & { readonly kind: 'power' };

/**
 * Makes a type of scale for a power. With an exponent less than 1, small values get more space:
 * `scalePower(0.5)` is a square root scale. Values below zero work also: the sign stays.
 */
export function scalePower(exponent: number): ScaleType {
	const raise = (value: number, power: number) => Math.sign(value) * Math.abs(value) ** power;
	return (domain, range): PowerScale => {
		// The ticks, the formats and the round ends are those of a linear scale.
		const linear = scaleLinear(domain, range);
		const line = scaleLinear([raise(domain[0], exponent), raise(domain[1], exponent)], range);
		const { bandwidth, ticks, tickFormat, valueFormat, nice } = linear;
		return Object.assign((value: number) => line(raise(value, exponent)), {
			kind: 'power' as const,
			domain,
			range,
			bandwidth,
			invert: (position: number) => raise(line.invert(position), 1 / exponent),
			ticks,
			tickFormat,
			valueFormat,
			nice
		});
	};
}
