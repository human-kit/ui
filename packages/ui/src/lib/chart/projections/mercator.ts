import type { Projection } from './types.js';

const RAD = Math.PI / 180;
/** The map is a square between these latitudes. A pole is at an infinite distance. */
const LIMIT = 85.0511287798066;

/**
 * The projection of most web maps. It keeps the angles, and it makes the regions near the poles
 * very large. Use it for a small area, and not for the values of the countries of the world.
 */
export const projectionMercator: Projection = (longitude, latitude) => {
	const angle = Math.min(Math.max(latitude, -LIMIT), LIMIT) * RAD;
	return [longitude * RAD, Math.log(Math.tan(Math.PI / 4 + angle / 2))];
};
