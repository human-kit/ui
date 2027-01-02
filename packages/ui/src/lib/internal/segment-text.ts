import { toAsciiDigits } from './ascii-digits.js';

/** The ASCII digit for one decimal digit of any script, such as `٥`. `undefined` for another text. */
export function toDigit(text: string): string | undefined {
	return /^\p{Nd}$/u.test(text) ? toAsciiDigits(text) : undefined;
}

/**
 * The segments of a date or a time are `contenteditable`, so that a phone shows its keyboard, but
 * only the picker writes in them. A `beforeinput` stops most edits. It cannot stop the text of an
 * IME composition, thus that text comes out again when the composition ends.
 *
 * A soft keyboard for text composes each letter, so the segment reads the last character of a
 * composition as it grows. A character that it takes ends the composition.
 *
 * The element stays the same one, and so do the focus and the refs of the picker. Its listeners go
 * away with it.
 */
export function segmentText(
	node: HTMLElement,
	options: {
		/** The text that the segment shows. */
		text: () => string;
		/**
		 * Takes the text that a keyboard sends without a key, such as a soft keyboard. It gives
		 * whether the segment took it.
		 */
		insert: (data: string) => boolean | void;
		/** Does what the `Backspace` key does. The keyboard of Android sends no such key. */
		erase: () => void;
	}
) {
	// The text node that Svelte writes in. An edit can add nodes beside it, or replace it.
	const own = node.firstChild as Text;

	function restore() {
		own.data = options.text();
		node.replaceChildren(own);
	}

	// The text of the composition whose last character the segment took. A keyboard can send it
	// again when it commits, and that must not type the character twice.
	let taken: string | null = null;
	const forget = () => (taken = null);

	function onBeforeInput(event: InputEvent) {
		event.preventDefault();
		if (event.inputType === 'deleteContentBackward') options.erase();
		if (event.inputType !== 'insertText' || !event.data) return;
		if (event.data !== taken) options.insert(event.data);
		forget();
	}

	function onInput(event: Event) {
		const { isComposing, data } = event as InputEvent;
		if (isComposing) {
			// A change of the text under a composition breaks it: only a character that the
			// segment takes does so. The others leave when the composition ends.
			if (!data || data === taken || !options.insert(data.slice(-1))) return;
			taken = data;
		}
		restore();
	}

	node.addEventListener('beforeinput', onBeforeInput);
	node.addEventListener('compositionstart', forget);
	node.addEventListener('blur', forget);
	node.addEventListener('input', onInput);
	node.addEventListener('compositionend', restore);
}
