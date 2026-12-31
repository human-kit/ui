/**
 * The events of a tap on `under` that the browser moved to `button`. The point of `pointerdown` is
 * the point of the finger. WebKit gives that event to what is there, and Chromium to the button.
 */
export function movedTap(
	under: Element,
	button: Element,
	{ pressTarget = under, offset = 3, detail = 1 } = {}
) {
	const { left, top, height } = under.getBoundingClientRect();
	const init = { bubbles: true, cancelable: true, composed: true };
	pressTarget.dispatchEvent(
		new PointerEvent('pointerdown', {
			...init,
			clientX: left + offset,
			clientY: top + height / 2,
			pointerType: 'touch'
		})
	);
	button.dispatchEvent(new MouseEvent('click', { ...init, detail }));
}
