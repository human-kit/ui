import { getContext, setContext, tick, untrack } from 'svelte';

type Id = string | number;

/* eslint-disable svelte/prefer-svelte-reactivity -- nothing renders from these: they are read
   when an event asks for a row, and `changes` and `follows` are the state that says when */

/** The rows without a `textValue`, whose text is only the one that they draw. */
const DRAWN_TEXT = Symbol('older-rows');

/**
 * Call it from an item without a `textValue`, and call what it returns when the item goes.
 */
export function useDrawnText(id: Id) {
	const rows = getContext<Set<Id> | undefined>(DRAWN_TEXT);
	rows?.add(id);
	return () => rows?.delete(id);
}

/**
 * The rows of an older query. With results from a server, they stay on screen until the new ones
 * come, and `Enter` must not select one of them.
 *
 * A row is old from the change of the text that found it on screen until `pending` ends. Without
 * `pending` right after the change, no row is.
 */
export function useOlderRows(
	pending: () => boolean,
	/** The ids of the enabled rows: the mounted ones, and all the ones of a virtualized list. */
	rows: () => (readonly Id[])[],
	/** The texts of the mounted rows. */
	labels: ReadonlyMap<Id, string>,
	element: (id: Id) => Element | null,
	/** Rows that are actions, which are never old. */
	actions?: ReadonlySet<Id>
) {
	// The arrays that `rows` gave at each change of the text. A change of a list makes a new
	// array, thus to keep them costs nothing until something asks for a row.
	let held: (readonly Id[])[] | null = null;
	// Without a first `pending`, a change of the text reads no row and tells no row of itself.
	let used = false;
	// Says that `held` changed. It stays quiet before the first `pending`, when no row is old:
	// the rows of a long list would look at each change for nothing.
	let changes = $state(0);
	// Both always read `pending`: its change is what gives them the first `held`.
	const waiting = $derived.by(() => {
		void changes;
		return !!pending() && !!held;
	});
	const old = $derived.by(() => {
		void pending();
		void changes;
		return new Set(held?.flat().filter((id) => !actions?.has(id)));
	});

	function keep(next: typeof held) {
		held = next;
		untrack(() => {
			if (used || pending()) changes += 1;
		});
	}

	// Rows whose text followed the query, such as `Create "…"`: they are not old ones.
	const followed = new Set<Id>();
	// Says that `followed` grew, one time for all the rows of a flush.
	let follows = $state(0);
	let telling = false;

	function follow(id: Id) {
		followed.add(id);
		if (telling) return;
		telling = true;
		queueMicrotask(() => {
			telling = false;
			follows += 1;
		});
	}

	const drawn = new Set<Id>();
	// The drawn texts of those rows at the change.
	const drawnBefore = new Map<Id, string | undefined>();
	setContext(DRAWN_TEXT, drawn);

	const textOf = (id: Id) => element(id)?.textContent?.trim();

	/** After the flush of a change: a drawn text that is another one now followed the query. */
	function compareDrawnTexts() {
		for (const id of drawn) {
			if (followed.has(id)) continue;
			const now = textOf(id);
			if (now && now !== (drawnBefore.get(id) ?? labels.get(id)?.trim())) follow(id);
		}
	}

	/** Without `pending`, no row is old: the answer came, the request failed, or there is none. */
	function release() {
		if (pending()) {
			used = true;
			if (held) untrack(compareDrawnTexts);
		} else {
			keep(null);
			followed.clear();
			drawnBefore.clear();
		}
	}
	$effect(release);

	function isOld(id: Id) {
		if (!waiting || !old.has(id)) return false;
		void follows;
		return !followed.has(id);
	}

	// The row that waits for the pointer to move. One at most.
	let unwatch: (() => void) | undefined;

	return {
		/** Whether the results of the current text are on their way. */
		get waiting() {
			return waiting;
		},
		/** Whether the text changed with rows on screen, and its results are not there. */
		get blocked() {
			return waiting && old.size > 0;
		},
		isOld,
		/**
		 * Call it when the text changes, before the consumer hears of it. A later call adds the
		 * rows that are on screen then.
		 */
		hold() {
			// A consumer part can change the text from its own effect.
			untrack(() => {
				const added = rows().filter((list) => list.length && !held?.includes(list));
				if (!held || added.length) keep([...(held ?? []), ...added]);
				if (used) {
					for (const id of drawn) if (!drawnBefore.has(id)) drawnBefore.set(id, textOf(id));
				}
				// A consumer can set `pending` in an effect: it has its value after the flush.
				void tick().then(release);
			});
		},
		/** Call it before a row takes a text. */
		relabel(id: Id, label: string) {
			untrack(() => {
				if (held && !drawn.has(id) && (labels.get(id) ?? label) !== label) follow(id);
			});
		},
		/** The pointer on an old row must not choose it, until it moves there after the answer. */
		point(id: Id | null, focus: (id: Id | null) => void) {
			unwatch?.();
			if (id === null || !untrack(() => isOld(id))) return focus(id);
			const row = element(id);
			const move = () => {
				// A disabled row takes no hover.
				if (row!.getAttribute('aria-disabled') !== 'true') this.point(id, focus);
			};
			row?.addEventListener('pointermove', move, { once: true });
			unwatch = () => row?.removeEventListener('pointermove', move);
		}
	};
}
