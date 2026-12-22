import type { Projection } from './types.js';

const RAD = Math.PI / 180;

/** The angle from the center, by the short way around the globe. */
function from(longitude: number, center: number) {
	const angle = longitude - center;
	return angle > 180 ? angle - 360 : angle < -180 ? angle + 360 : angle;
}

/** The options of `projectionAlbers`. */
export type AlbersOptions = {
	/** The longitude that goes up straight in the middle of the map, in degrees. The default is 0. */
	longitude?: number;
	/**
	 * The two latitudes with a correct scale, in degrees. Take them at one sixth of the height of the
	 * region from its bottom and from its top. The default is 30 and 60.
	 */
	parallels?: readonly [number, number];
};

/**
 * Makes a projection of a country or a continent that keeps the areas. The region must be on one
 * side of the equator, or near it on the two sides.
 */
export function projectionAlbers({
	longitude: center = 0,
	parallels: [a, b] = [30, 60]
}: AlbersOptions = {}): Projection {
	const [s0, s1] = [Math.sin(a * RAD), Math.sin(b * RAD)];
	const n = (s0 + s1) / 2;
	// Two latitudes that are symmetrical around the equator make a cylinder, not a cone.
	if (Math.abs(n) < 1e-6) {
		const c = Math.cos(a * RAD);
		return (longitude, latitude) => [
			from(longitude, center) * RAD * c,
			Math.sin(latitude * RAD) / c
		];
	}
	const c = 1 + s0 * (2 * n - s0);
	const radius = (latitude: number) =>
		Math.sqrt(Math.max(0, c - 2 * n * Math.sin(latitude * RAD))) / n;
	const origin = radius((a + b) / 2);
	return (longitude, latitude) => {
		const turn = from(longitude, center) * RAD * n;
		const r = radius(latitude);
		return [r * Math.sin(turn), origin - r * Math.cos(turn)];
	};
}
