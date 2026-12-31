/** A movement to rest: the position and the velocity (px/ms) at each moment, in closed form. */
export type Movement = (elapsed: number) => { position: number; velocity: number };

/** How fast a slide goes to its place (1/ms): it is there after about a third of a second. */
export const SNAP_RATE = 0.024;
/** How fast a free movement slows down. The same feel as a flick on a phone. */
export const FREE_RATE = 1 / 325;

/**
 * A critically damped spring from `from` to `to` that starts with `velocity`. A movement that
 * replaces another one takes its velocity, thus there is no visible stop between them.
 *
 * The start velocity has a limit: a faster one would go past the target and come back, and a
 * slide that comes back looks like a different slide won.
 */
export function movement(from: number, to: number, velocity: number, rate: number): Movement {
	const offset = from - to;
	const limit = rate * Math.abs(offset);
	const start =
		offset * velocity < 0 ? Math.sign(velocity) * Math.min(Math.abs(velocity), limit) : velocity;
	const slope = start + rate * offset;
	return (elapsed) => {
		const decay = Math.exp(-rate * elapsed);
		return {
			position: to + (offset + slope * elapsed) * decay,
			velocity: (slope - rate * (offset + slope * elapsed)) * decay
		};
	};
}
