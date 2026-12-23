/* eslint-disable svelte/prefer-svelte-reactivity -- Each change makes a new Map. */
import type { EntryKey } from './entries.js';

/**
 * The changes that wait for the answer of the consumer. A change with a promise stays on the
 * screen until the promise ends.
 */
export class PendingChanges<E> {
	entries: ReadonlyMap<EntryKey, E> = $state.raw(new Map());

	has(id: EntryKey) {
		return this.entries.has(id);
	}

	/**
	 * Gives `false` for a refused change or a failed promise. The answer is immediate without a
	 * promise, thus the change and the focus come in the same step.
	 */
	settle(
		id: EntryKey,
		entry: E,
		answer: void | boolean | PromiseLike<void | boolean>
	): boolean | Promise<boolean> {
		if (!answer || answer === true) return answer !== false;
		this.entries = new Map(this.entries).set(id, entry);
		const finish = (accepted: boolean) => {
			// A newer change of the same bar can wait too.
			if (this.entries.get(id) === entry) {
				const entries = new Map(this.entries);
				entries.delete(id);
				this.entries = entries;
			}
			return accepted;
		};
		return Promise.resolve(answer).then(
			(value) => finish(value !== false),
			() => finish(false)
		);
	}
}
