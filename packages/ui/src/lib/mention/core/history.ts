/**
 * The mentions that the native undo of a field can bring back. The browser owns the undo stack.
 * It gives back only text, and it can put several edits in one step, thus it can go to each
 * state that the field had. This keeps all of them on two sides, each one as the change from
 * its neighbor.
 */

import { diffText } from './ranges.js';
import type { MentionRange } from './markup.js';

/** The text of a field and its mentions at one moment. */
export type MentionFieldState = { text: string; ranges: MentionRange[] };

/** Turns a state into a neighbor: `length` characters at `start` become `text`. */
type Step = { start: number; length: number; text: string; ranges: MentionRange[] };

function stepBetween(from: MentionFieldState, to: MentionFieldState): Step {
	const edit = diffText(from.text, to.text) ?? { start: 0, oldEnd: 0, newEnd: 0 };
	const { start, oldEnd, newEnd } = edit;
	return { start, length: oldEnd - start, text: to.text.slice(start, newEnd), ranges: to.ranges };
}

const apply = ({ text }: MentionFieldState, step: Step): MentionFieldState => ({
	text: text.slice(0, step.start) + step.text + text.slice(step.start + step.length),
	ranges: step.ranges
});

/** Drops the farthest steps of a side: about a million characters stay, at most 10 000 steps. */
function trim(side: Step[]) {
	let size = 0;
	let index = side.length;
	while (index > 0 && size < 1_000_000) {
		const { text, ranges } = side[--index];
		size += 100 + text.length + 10 * ranges.length;
	}
	side.splice(0, index);
}

export class MentionHistory {
	/** The state of the field, where the two sides meet. */
	#now: MentionFieldState = { text: '', ranges: [] };
	#undo: Step[] = [];
	#redo: Step[] = [];

	/** Makes `after` the state of the field, with the state before it on `side`. */
	#add(side: Step[], after: MentionFieldState) {
		// The top step of the other side starts at the old state: make it start at the new one.
		const other = side === this.#undo ? this.#redo : this.#undo;
		const top = other.pop();
		if (top) other.push(stepBetween(after, apply(this.#now, top)));
		side.push(stepBetween(after, this.#now));
		this.#now = after;
		trim(side);
		trim(other);
	}

	/**
	 * A change that is not an undo or a redo. The redo side stays: WebKit can redo after a
	 * new edit.
	 */
	record(after: MentionFieldState) {
		this.#add(this.#undo, after);
	}

	/**
	 * An undo or a redo of the browser changed the field to `after`. Gives the mentions of
	 * the nearest state with that text, or `after.ranges` when there is none.
	 */
	travel(redo: boolean, after: MentionFieldState): MentionRange[] {
		const [from, to] = redo ? [this.#redo, this.#undo] : [this.#undo, this.#redo];
		// The other side too: in WebKit an undo can go to a state of the redo side.
		const found = this.#go(from, to, after.text) ?? this.#go(to, from, after.text);
		// A text that the field did not have is one more state.
		if (!found) this.#add(to, after);
		return (found ?? after).ranges;
	}

	/** Moves to the nearest state of the side `from` that has `text`. */
	#go(from: Step[], to: Step[], text: string): MentionFieldState | undefined {
		const passed: Step[] = [];
		let state = this.#now;
		for (let index = from.length - 1; index >= 0; index--) {
			const step = from[index];
			const next = apply(state, step);
			const { start, length } = step;
			passed.push({
				start,
				length: step.text.length,
				text: state.text.slice(start, start + length),
				ranges: state.ranges
			});
			state = next;
			if (state.text === text) {
				from.length = index;
				to.push(...passed);
				return (this.#now = state);
			}
		}
	}
}
