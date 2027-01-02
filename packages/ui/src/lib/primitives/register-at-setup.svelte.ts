import { untrack } from 'svelte';

/**
 * Registers a part with its root during setup, and again each time the key changes. The
 * unregister runs on destroy. Call it during component setup.
 *
 * The effect runs again for each change of what `key` reads, also when the key stays equal. A
 * prop from a spread changes with each new object. Thus, where a second registration has an
 * effect on the root, give a `$derived` value as the key. The helper has no `$derived` of its
 * own, because each part of a page of fields pays for it.
 *
 * `$effect(() => register(key))` does the same, but its first run writes the state of the root
 * while the page mounts: a state write in an effect of the mount flush makes each later effect
 * of that flush copy the earlier writes, and a page of fields paid that once per label. Here the
 * first registration happens in setup, and the effect only follows a new key.
 *
 * The cleanup is a render effect (`$effect.pre`), which runs at once in setup. A normal
 * `$effect` has no cleanup until its first run, and a part that leaves before that run (a branch
 * that swaps while the page mounts) would keep its registration for ever.
 */
export function registerAtSetup<K>(register: (key: K) => () => void, key: () => K): void {
	let unregister = register(untrack(key));
	let initialRun = true;
	$effect.pre(() => {
		const current = key();
		if (!initialRun) unregister = untrack(() => register(current));
		initialRun = false;
		return () => unregister();
	});
}

/**
 * The ids that the parts of a root registered, for an `aria-labelledby` or an
 * `aria-describedby`. A part with the same id as another one has its own entry: the unregister
 * of one part leaves the other.
 *
 * The entries are plain data and only a signal tells the readers that they changed. A state
 * array that each call rewrites from its own read (`ids = ids.filter(...)`) can lose a write: an
 * unregister that runs while a swapped branch mounts reads the value from before the new part
 * registered, and writes it back without the new part.
 */
export class IdRegistry {
	readonly #entries: { id: string }[] = [];
	#changed = $state.raw({});

	/** Adds an id. The returned function removes this one entry. */
	register = (id: string): (() => void) => {
		const entry = { id };
		this.#entries.push(entry);
		this.#changed = {};
		return () => {
			const at = this.#entries.indexOf(entry);
			if (at === -1) return;
			this.#entries.splice(at, 1);
			this.#changed = {};
		};
	};

	/** The ids in the order of the registration. */
	get ids(): string[] {
		void this.#changed;
		return this.#entries.map((entry) => entry.id);
	}

	/** The ids as the value of an attribute, or `undefined` with no id. */
	get list(): string | undefined {
		const ids = this.ids;
		return ids.length > 0 ? ids.join(' ') : undefined;
	}

	/** The id that registered last, for a part that has one label. */
	get last(): string | undefined {
		const ids = this.ids;
		return ids[ids.length - 1];
	}
}
