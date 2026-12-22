/**
 * A map projection: it changes a longitude and a latitude, in degrees, to a position on a plane.
 * The y axis goes up. The unit is not important, because the map fills the plot.
 */
export type Projection = (longitude: number, latitude: number) => [x: number, y: number];
