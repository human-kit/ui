import { trackInteractionModality } from '../primitives/input-modality.js';

/**
 * Opens the panel of a picker when a finger presses its input.
 *
 * The segments are editable text: the focus of a finger brings the on-screen keyboard, which then
 * covers the panel. So the press of a finger never gets to the segments. Everything else does: a
 * mouse, the keys, and the press of a screen reader, which has no size and which must go on to
 * the segment, because the user types there with the keyboard of the reader.
 *
 * It listens in the capture phase, before the handlers of the segments.
 */
export function openOnTouch(input: HTMLElement, open: (event: Event) => void): () => void {
	let isFinger = false;

	function handle(event: Event) {
		if (event.type === 'pointerdown') {
			const { pointerType, width, height } = event as PointerEvent;
			isFinger = pointerType === 'touch' && width + height > 0;
			// No part sees this press, so it is recorded here. Without it the panel shows a focus ring.
			if (isFinger) trackInteractionModality(event, input);
			return;
		}
		if (event.type === 'pointercancel') isFinger = false;
		if (!isFinger) return;
		// The `mousedown` that the browser makes from a touch is what moves the focus.
		event.preventDefault();
		event.stopPropagation();
		if (event.type !== 'click') return;
		isFinger = false;
		open(event);
	}

	const types = ['pointerdown', 'pointercancel', 'mousedown', 'click'];
	for (const type of types) input.addEventListener(type, handle, true);
	return () => {
		for (const type of types) input.removeEventListener(type, handle, true);
	};
}
