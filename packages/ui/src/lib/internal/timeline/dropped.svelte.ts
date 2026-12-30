import { tick } from 'svelte';
import type { EntryKey } from './entries.js';

/**
 * The bar that the user just dropped at a new place. It keeps the mark until its animations end,
 * thus a bar that leaves the document and comes back does not play them again.
 */
export class Dropped {
	#mark: { id: EntryKey } | null = $state.raw(null);

	has(id: EntryKey) {
		return this.#mark?.id === id;
	}

	clear() {
		this.#mark = null;
	}

	async mark(id: EntryKey, root: Element | null) {
		const mark = { id };
		this.#mark = mark;
		await tick();
		const animations = Array.from(root?.querySelectorAll('[data-dropped]') ?? []).flatMap((bar) =>
			bar.getAnimations({ subtree: true })
		);
		await Promise.allSettled(
			animations
				// An animation without an end, such as a spinner, is not a part of the drop.
				.filter(({ effect }) => effect?.getComputedTiming().endTime !== Infinity)
				.map(({ finished }) => finished)
		);
		if (this.#mark === mark) this.#mark = null;
	}
}
