import { tick } from 'svelte';

type Id = string | number;

/**
 * The rows of an older query. With results from a server, they stay on screen until the new ones
 * come, and `Enter` must not select one of them.
 *
 * A row is old from the change of the text that found it on screen until `pending` ends. Without
 * `pending` right after the change, no row is.
 */
export function useOlderRows(
	pending: () => boolean,
	/** The ids of the mounted rows, and the ones that a virtualized list holds. */
	ids: () => Iterable<Id>,
	/** The texts of the mounted rows. */
	labels: ReadonlyMap<Id, string>
) {
	// The old rows with their texts.
	let held = $state.raw<Map<Id, string | undefined> | null>(null);
	const waiting = $derived(held !== null && pending());

	/** Without `pending`, no row is old: the answer came, the request failed, or there is none. */
	function release() {
		if (!pending()) held = null;
	}
	$effect(release);

	/** The held rows and the ones that are on screen now. */
	function collect() {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- never changed after it is held
		const rows = new Map(held);
		// A row that a virtualized list did not mount has no text.
		for (const id of ids()) rows.set(id, labels.get(id) ?? rows.get(id));
		return rows;
	}

	return {
		/** Whether the results of the current text are on their way. */
		get waiting() {
			return waiting;
		},
		isOld(id: Id) {
			if (!waiting || !held!.has(id)) return false;
			const before = held!.get(id);
			const now = labels.get(id);
			// A row whose text changed with the query, such as `Create "…"`, is not an old one.
			return !before || !now || before === now;
		},
		/**
		 * Call it when the user changes the text, before the consumer hears of it. A later call
		 * adds the rows that are on screen then.
		 */
		hold() {
			held = collect();
			// A consumer can set `pending` in an effect: it has its value after the flush.
			void tick().then(release);
		}
	};
}
