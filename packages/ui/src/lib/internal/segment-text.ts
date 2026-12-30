/**
 * The segments of a date or a time are `contenteditable`, so that a phone shows its keyboard, but
 * only the picker writes in them. A `beforeinput` stops most edits. It cannot stop the text of an
 * IME composition, thus that text comes out again when the composition ends.
 *
 * The element stays the same one, and so do the focus and the refs of the picker.
 */
export function segmentText(
	node: HTMLElement,
	options: {
		/** The text that the segment shows. */
		text: () => string;
		/** Takes the text that a keyboard sends without a key, such as a soft keyboard. */
		insert: (data: string) => void;
	}
) {
	// The text node that Svelte writes in. An edit can add nodes beside it, or replace it.
	const own = node.firstChild as Text;

	function restore() {
		own.data = options.text();
		node.replaceChildren(own);
	}

	function onBeforeInput(event: InputEvent) {
		event.preventDefault();
		if (event.inputType === 'insertText' && event.data) options.insert(event.data);
	}

	function onInput(event: Event) {
		// A change of the text under a composition breaks it: its end restores the text.
		if (!(event as InputEvent).isComposing) restore();
	}

	node.addEventListener('beforeinput', onBeforeInput);
	node.addEventListener('input', onInput);
	node.addEventListener('compositionend', restore);

	return {
		destroy() {
			node.removeEventListener('beforeinput', onBeforeInput);
			node.removeEventListener('input', onInput);
			node.removeEventListener('compositionend', restore);
		}
	};
}
