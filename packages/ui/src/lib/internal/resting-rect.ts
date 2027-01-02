const isSet = (value: string | undefined) => !!value && value !== 'none';
const near = (value: number, other: number) => Math.abs(value - other) < 0.01;

/**
 * The rect of an element without its own `scale`, as a property or inside `transform`. A part that
 * sinks under the finger is smaller for a moment, and what is placed from it must not move with it.
 * A translation, a turn and the transforms of the ancestors count.
 */
export function restingRectOf(element: Element): DOMRect {
	const rect = element.getBoundingClientRect();
	const css = element.ownerDocument.defaultView!.getComputedStyle(element);
	// Read after the rect, thus on clean styles: an element with no transform costs nothing more.
	if (!isSet(css.scale) && !isSet(css.transform)) return rect;

	// `offsetWidth` is not there for an SVG shape, and `clientWidth` is 0 for an inline box, which
	// no transform moves.
	const { offsetWidth, offsetHeight, clientWidth } = element as HTMLElement;
	if (!offsetWidth || !offsetHeight || !clientWidth) return rect;

	let [x, y = x] = isSet(css.scale) ? css.scale.split(' ').map(Number) : [1];
	let turned = isSet(css.rotate);
	const matrix = css.transform.slice(css.transform.indexOf('(') + 1, -1).split(',');
	if (matrix.length === 6) {
		const [a, b, c, d] = matrix.map(Number);
		if (b || c) {
			// A turn with one scale for the two axes. A skew has no scale to take away.
			if (!near(a, d) || !near(b, -c)) return rect;
			turned = true;
			x *= Math.hypot(a, b);
			y *= Math.hypot(a, b);
		} else {
			x *= a;
			y *= d;
		}
	}
	if (!(x > 0 && y > 0) || (x === 1 && y === 1)) return rect;

	// The point that stays in its place, as a part of the size.
	const [originX, originY] = css.transformOrigin.split(' ').map(parseFloat);
	const atX = originX / offsetWidth;
	const atY = originY / offsetHeight;
	// The rect of a turned element says no more than where its center is.
	if (turned && !(near(x, y) && near(atX, 0.5) && near(atY, 0.5))) return rect;

	const width = rect.width / x;
	const height = rect.height / y;
	return new DOMRect(
		rect.x + atX * (rect.width - width),
		rect.y + atY * (rect.height - height),
		width,
		height
	);
}
