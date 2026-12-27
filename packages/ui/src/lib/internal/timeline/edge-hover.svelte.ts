import { flushSync } from 'svelte';

/**
 * The resize edges of the scheduler and of the gantt chart, on demand. A screen with hundreds of
 * items builds no edge until the pointer comes: only the item under a mouse or a pen has them, and
 * an item with active handles for a finger. Both components use this one class, thus the rule is
 * one.
 */
export class EdgeHover {
	/** The id, as text, of the item that has its edges. */
	id: string | null = $state.raw(null);
	/** The item under the pointer now. While a drag runs, `id` waits for the end of the drag. */
	#over: string | null = null;

	/**
	 * A pen that touches the screen with no hover before is a finger: its pointerover comes with the
	 * button down, and it takes the edges of an item that its tap selects.
	 */
	static #hovers = ({ pointerType, buttons }: PointerEvent) =>
		pointerType === 'mouse' || (pointerType === 'pen' && buttons === 0);

	/** A pointer comes over an item (its id), or over something else (`null`). */
	over(event: PointerEvent, id: string | null, dragging: boolean) {
		if (!EdgeHover.#hovers(event)) return;
		this.#over = id;
		if (!dragging) this.id = id;
	}

	/** The pointer leaves an item. */
	out(dragging: boolean) {
		this.#over = null;
		if (!dragging) this.id = null;
	}

	/** The end of a drag: the edges go to the item under the pointer. */
	settle() {
		this.id = this.#over;
	}

	/**
	 * Whether a press acts as a finger: it is a finger, or a pen that did not hover over the item. Such
	 * a press takes the edges of an item only when it is active.
	 */
	fingerPress({ pointerType }: PointerEvent, id: string | null) {
		return pointerType === 'touch' || (pointerType === 'pen' && this.id !== id);
	}

	/**
	 * The edge under a press that came before the pointer came over the item: a view that opens under
	 * a still pointer, an item that moved there, a script. The item builds its edges now, and the page
	 * tells which one is under the pointer: the same answer as when they were there. Your CSS decides
	 * the place of an edge.
	 */
	under(event: PointerEvent, id: string | null, selector: string): HTMLElement | undefined {
		const target = event.target as Element;
		if (event.pointerType !== 'mouse' || this.id === id) return;
		this.#over = this.id = id;
		flushSync();
		const hit = target.ownerDocument.elementFromPoint(event.clientX, event.clientY);
		return hit?.closest<HTMLElement>(selector) ?? undefined;
	}
}
