/**
 * The place of the drawing of a plot on the screen: its left and top edges, and how many pixels of the
 * screen one of its pixels has. It is not 1 in a page that CSS makes larger or smaller, with `zoom` or
 * with `scale`, and for an SVG that CSS gives another size.
 */
export function drawingOf(
	plot: SVGSVGElement,
	width: number,
	height: number
): [left: number, top: number, size: number] {
	const box = plot.getBoundingClientRect();
	// As the `viewBox` of the plot: all of the drawing, in the middle of the SVG.
	const size = Math.min(box.width / width, box.height / height);
	return [
		box.left + (box.width - width * size) / 2,
		box.top + (box.height - height * size) / 2,
		size
	];
}
