import { createSubscriber } from 'svelte/reactivity';
import type { Readable } from 'svelte/store';

type Id = string | number;

/** Who shows which item of one menu, and the item with the highlight. */
class HighlightRows {
	current: string | null = null;
	readonly #updates = new Map<string, Set<() => void>>();

	constructor(focusedId: Readable<Id | null>) {
		// For the life of the store: the two belong to the same menu, and go away together.
		focusedId.subscribe((id) => {
			const before = this.current;
			this.current = id === null ? null : String(id);
			this.#tell(before);
			this.#tell(this.current);
		});
	}

	add(key: string, update: () => void) {
		const updates = this.#updates.get(key) ?? new Set();
		this.#updates.set(key, updates.add(update));
		return () => {
			updates.delete(update);
			if (updates.size === 0 && this.#updates.get(key) === updates) this.#updates.delete(key);
		};
	}

	#tell(key: string | null) {
		if (key !== null) this.#updates.get(key)?.forEach((update) => update());
	}
}

const rowsOf = new WeakMap<object, HighlightRows>();

/**
 * Tells one item of a menu whether it has the highlight. A move of the highlight then runs two
 * items. When each item reads the store, it runs all of them, for each key and for each row that
 * the pointer goes over.
 */
export function highlightReader(focusedId: Readable<Id | null>): (id: Id) => boolean {
	let rows = rowsOf.get(focusedId);
	if (!rows) rowsOf.set(focusedId, (rows = new HighlightRows(focusedId)));
	const all = rows;
	let key: string | undefined;
	let track: () => void;

	return (id) => {
		if (key !== String(id)) {
			const own = (key = String(id));
			track = createSubscriber((update) => all.add(own, update));
		}
		track();
		return all.current === key;
	};
}
