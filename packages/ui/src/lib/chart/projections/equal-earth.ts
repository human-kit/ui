import type { Projection } from './types.js';

const RAD = Math.PI / 180;
const [A1, A2, A3, A4] = [1.340264, -0.081106, 0.000893, 0.003796];
const M = Math.sqrt(3) / 2;

/**
 * A projection of the world that keeps the areas: a region has the size on the map that it has on
 * the globe. Use it for the values of the countries of the world.
 */
export const projectionEqualEarth: Projection = (longitude, latitude) => {
	const l = Math.asin(M * Math.sin(latitude * RAD));
	const l2 = l * l;
	const l6 = l2 * l2 * l2;
	return [
		(longitude * RAD * Math.cos(l)) / (M * (A1 + 3 * A2 * l2 + l6 * (7 * A3 + 9 * A4 * l2))),
		l * (A1 + A2 * l2 + l6 * (A3 + A4 * l2))
	];
};
