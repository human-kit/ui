// The click of the release of a pointer drag. The components that drag share it.

// How long the click of a release can take.
const CLICK_WAIT_MS = 500;

/**
 * The click that follows the release of a drag is not a click on what was pressed. A mouse sends it
 * at once. A finger sends it in a later task, thus the wait. A new press has a click of its own,
 * and the click of a key or of a script has no `detail`.
 */
export function suppressClick(view: Window) {
	const controller = new AbortController();
	const options = { capture: true, signal: controller.signal };
	view.addEventListener(
		'click',
		(event) => {
			if (event.detail === 0) return;
			controller.abort();
			event.preventDefault();
			event.stopPropagation();
		},
		options
	);
	view.addEventListener('pointerdown', () => controller.abort(), options);
	view.setTimeout(() => controller.abort(), CLICK_WAIT_MS);
}

/**
 * The drag ended while its pointer is still down, for example by `Escape`. The release is still to
 * come, and its click is not a click either. The listeners do not need the component: it can
 * unmount before the release.
 */
export function swallowClickAtRelease(view: Window, pointerId: number) {
	const controller = new AbortController();
	const options = { capture: true, signal: controller.signal };
	view.addEventListener(
		'pointerup',
		(event) => {
			if (event.pointerId !== pointerId) return;
			controller.abort();
			suppressClick(view);
		},
		options
	);
	// A new press says that the release of the old one did not arrive, or that the browser
	// cancelled the pointer. A second finger on the page is not a new press.
	view.addEventListener(
		'pointerdown',
		(event) => (event.isPrimary || event.pointerId === pointerId) && controller.abort(),
		options
	);
}
