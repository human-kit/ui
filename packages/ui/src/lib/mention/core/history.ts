/**
 * The mentions that the native undo of a field can bring back. The browser owns the undo stack
 * and gives back only text, thus this keeps a sparse copy of its two sides: the states that had
 * a mention which the next change removed, and the states with the same text as one of those, so
 * that the order tells them apart.
 */

import type { MentionRange } from './markup.js';

/** The text of a field and its mentions at one moment. */
export type MentionFieldState = { text: string; ranges: MentionRange[] };

// Bounds the memory: at most 1 000 000 characters, and each state counts as 10 000 or more.
function keep(side: MentionFieldState[], state: MentionFieldState) {
	side.push(state);
	while (side.reduce((size, { text }) => size + text.length + 10_000, 0) > 1_000_000) side.shift();
}

export class MentionHistory {
	#undo: MentionFieldState[] = [];
	#redo: MentionFieldState[] = [];

	#add(side: MentionFieldState[], before: MentionFieldState, after: MentionFieldState) {
		const lost = before.ranges.some(
			({ token }) => !after.ranges.some((range) => range.token === token)
		);
		const known = (state: MentionFieldState) => state.text === before.text;
		if (lost || this.#undo.some(known) || this.#redo.some(known)) keep(side, before);
	}

	/** A change that is not an undo or a redo. It ends the redo states, as in the browser. */
	record(before: MentionFieldState, after: MentionFieldState) {
		this.#add(this.#undo, before, after);
		this.#redo = [];
	}

	/**
	 * An undo or a redo of the browser took the field from `before` to `after`. Gives the
	 * mentions that the text had then, or `after.ranges` when no state has that text.
	 */
	travel(redo: boolean, before: MentionFieldState, after: MentionFieldState): MentionRange[] {
		const [from, to] = redo ? [this.#redo, this.#undo] : [this.#undo, this.#redo];
		let index = from.length - 1;
		while (index >= 0 && from[index].text !== after.text) index -= 1;
		if (index < 0) {
			this.#add(to, before, after);
			return after.ranges;
		}
		// The states that the browser passed over go to the other side, the nearest one on top.
		const [found, ...passed] = from.splice(index);
		// A move from one side to the other: the sizes need no new limit.
		to.push(before, ...passed.reverse());
		return found.ranges;
	}
}
