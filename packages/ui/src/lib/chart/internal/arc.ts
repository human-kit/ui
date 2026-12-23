import { round } from './path.js';

const TAU = 2 * Math.PI;

/** The position at a radius and an angle. The angle starts at the top and goes clockwise. */
export function polar(r: number, angle: number): [number, number] {
	return [round(r * Math.sin(angle)), round(-r * Math.cos(angle))];
}

/**
 * The `d` attribute of a slice of a ring with its center at 0,0: from the angle `a0` to the
 * angle `a1`, between the radius `r0` and the radius `r1`. A radius `r0` of 0 makes a slice of a
 * pie. A full circle is two half circles, because one arc cannot start and end at one position.
 */
export function arcPath(r0: number, r1: number, a0: number, a1: number): string {
	if (a1 - a0 >= TAU - 1e-9) {
		const ring = (r: number, sweep: number) =>
			`M0,${-r}A${r},${r} 0 1 ${sweep} 0,${r}A${r},${r} 0 1 ${sweep} 0,${-r}Z`;
		// The inner circle goes the other way, thus it makes a hole.
		return ring(round(r1), 1) + (r0 > 0 ? ring(round(r0), 0) : '');
	}
	const large = a1 - a0 > Math.PI ? 1 : 0;
	const side = (r: number, to: number, sweep: number) =>
		`A${round(r)},${round(r)} 0 ${large} ${sweep} ${polar(r, to)}`;
	return (
		`M${polar(r1, a0)}${side(r1, a1, 1)}` +
		(r0 > 0 ? `L${polar(r0, a1)}${side(r0, a0, 0)}` : 'L0,0') +
		'Z'
	);
}

/**
 * The distance from a position to a slice, for the search of the nearest point: 0 in the slice.
 * The start angle is in the slice and the end angle is not, thus a position on the line between two
 * slices is in one slice only.
 *
 * A ring can be thinner than a finger, thus a position near it is enough. The chart takes a point
 * less than 40 pixels away. The factor makes that 12 pixels, and the rest of the hole stays free.
 */
export function arcDistance(r0: number, r1: number, a0: number, a1: number, x: number, y: number) {
	const r = Math.hypot(x, y);
	// From the start of the slice, clockwise.
	const angle = (Math.atan2(x, -y) - a0 + 2 * TAU) % TAU;
	const past = angle - a1 + a0;
	const beside = past < 0 ? 0 : Math.min(past, TAU - angle) * r + 1e-6;
	return (Math.hypot(Math.max(r0 - r, 0, r - r1), beside) / 0.3) ** 2;
}
