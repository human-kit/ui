/** A pause of this length starts a new search. */
const RESET_MS = 500;

/**
 * The item that a typed search goes to, from `items[current]` on and around the list. `current` is
 * -1 when no item has the focus.
 *
 * One character, also typed more than one time, goes to the next item that starts with it. A longer
 * text stays on the current item while it agrees.
 */
export function matchTypeahead<T>(
	search: string,
	items: readonly T[],
	current: number,
	textOf: (item: T) => string | null | undefined
): T | undefined {
	let text = search.trim().toLowerCase();
	if (!text) return undefined;
	const isRepeated = text === text[0].repeat(text.length);
	if (isRepeated) text = text[0];
	const start = isRepeated ? current + 1 : Math.max(current, 0);
	for (let offset = 0; offset < items.length; offset += 1) {
		const item = items[(start + offset) % items.length];
		if (textOf(item)?.trim().toLowerCase().startsWith(text)) return item;
	}
	return undefined;
}

/** The characters of a search, as the user types them. */
export function createTypeaheadBuffer() {
	let buffer = '';
	let timer: ReturnType<typeof setTimeout> | undefined;

	function clear() {
		clearTimeout(timer);
		buffer = '';
	}

	return {
		/** Adds a character and gives the text of the search. */
		add(char: string): string {
			clearTimeout(timer);
			timer = setTimeout(clear, RESET_MS);
			return (buffer += char);
		},
		clear
	};
}
