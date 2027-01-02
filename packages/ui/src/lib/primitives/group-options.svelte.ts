/* eslint-disable svelte/prefer-svelte-reactivity --
   Plain collections, tracked as a whole by one signal: a signal for each option costs memory and
   mount time, and the options change seldom. */

/** One option of a group, such as a radio. */
export type GroupOption<V> = {
	value: V;
	isDisabled: boolean;
	form?: string;
	element?: HTMLElement | null;
	/** What tells two options with the same value apart. */
	owner?: unknown;
};

/**
 * The options of a `RadioGroup`, a `CheckboxGroup` or a `ToggleGroup`: who is in the group, and in
 * which order.
 */
export class GroupOptions<V> {
	readonly #options = new Map<V, GroupOption<V>>();
	readonly #error: string;
	// The signal moves when an option joins or leaves the group, or changes its state. An option that
	// registers again with its element only orders the values.
	#version = $state(0);
	// The count behind the signal, written without being read: a registration from an effect must not
	// make that effect depend on the options.
	#changes = 0;
	#sorted: GroupOption<V>[] | null = null;
	readonly #replaced = new Set<unknown>();

	/** @param error The message for two options with one value. */
	constructor(error: string) {
		this.#error = error;
	}

	#change() {
		this.#sorted = null;
		this.#version = ++this.#changes;
	}

	/** The options by their value, in the order of the registration. */
	get all(): ReadonlyMap<V, GroupOption<V>> {
		void this.#version;
		return this.#options;
	}

	/**
	 * The options in the order of the page. Each radio of a group with no selection asks for it, to
	 * find the tab stop: the answer is the same until the end of the update.
	 */
	get sorted(): readonly GroupOption<V>[] {
		const all = this.all;
		if (this.#sorted) return this.#sorted;
		const options = [...all.values()];
		// While the group mounts, no option is in the page: they register in the order of the page.
		if (options[0]?.element?.isConnected) {
			// A sort compares each option with the one before it, as `b`. Asked of that one, the browser
			// does not have to look through all of the options.
			options.sort(({ element: a }, { element: b }) =>
				a && b && b.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_PRECEDING ? -1 : 1
			);
		}
		queueMicrotask(() => (this.#sorted = null));
		return (this.#sorted = options);
	}

	/** The values that the user can choose, in the order of the page. */
	get enabled(): V[] {
		return this.sorted.filter((option) => !option.isDisabled).map((option) => option.value);
	}

	/** The next value that the user can choose. It goes on at the other end. */
	next(current: V | null, step: 1 | -1): V | null {
		const values = this.enabled;
		const index = values.indexOf(current as V);
		if (index < 0) return values.at(step > 0 ? 0 : -1) ?? null;
		return values.at((index + step) % values.length)!;
	}

	/**
	 * Adds an option, or follows a change of it. It gives `false` when only the element is new.
	 *
	 * The option of a new branch comes before the old one goes, and in a list with no keys the values
	 * move from one option to the next: the new option takes the value. Only an option that comes back
	 * for its value in the same update is a duplicate.
	 */
	register(option: GroupOption<V>): boolean {
		const { value, element, owner } = option;
		const last = this.#options.get(value);
		if (last && last.owner !== owner) {
			if (!last.element?.isConnected || this.#replaced.has(owner)) throw new Error(this.#error);
			this.#replaced.add(last.owner);
			queueMicrotask(() => this.#replaced.clear());
		} else if (last && last.isDisabled === option.isDisabled && last.form === option.form) {
			if (last.element !== element) {
				last.element = element;
				this.#sorted = null;
				// An option that joins the others is not in the page yet. It can come before the first one.
				const [first] = this.#options.values();
				if (first.element?.isConnected && !element?.isConnected) {
					queueMicrotask(() => this.#change());
				}
			}
			return false;
		}
		this.#options.set(value, option);
		this.#change();
		return true;
	}

	/** Removes an option, unless another one has its value now. */
	unregister(value: V, owner?: unknown): boolean {
		this.#replaced.delete(owner);
		if (owner && this.#options.get(value)?.owner !== owner) return false;
		if (!this.#options.delete(value)) return false;
		this.#change();
		return true;
	}
}
