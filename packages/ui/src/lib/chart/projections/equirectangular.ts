import type { Projection } from './types.js';

/** Uses the longitude and the latitude as the position. It is correct only near the equator. */
export const projectionEquirectangular: Projection = (longitude, latitude) => [longitude, latitude];
