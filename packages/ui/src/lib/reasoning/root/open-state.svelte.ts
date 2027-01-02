/**
 * The open state of a part that is a `Collapsible.Root` inside: the part holds it, and gives it to
 * the collapsible as a controlled `open`. Thus the part can show it in its own attributes on the
 * server too, and can tell a change of the user from a change of its own code.
 *
 * The rules are the rules of `Collapsible.Root`: `open` wins when it is given, the internal state
 * holds the rest, and `controlledOpen` stops the write-back.
 */
export class OpenState {
	#internal = $state.raw(false);
	readonly #open: () => boolean | undefined;
	readonly #controlled: () => boolean;
	readonly #write: (open: boolean) => void;
	readonly #notify: () => ((open: boolean) => void) | undefined;

	constructor(
		initial: boolean,
		open: () => boolean | undefined,
		controlled: () => boolean,
		write: (open: boolean) => void,
		notify: () => ((open: boolean) => void) | undefined
	) {
		this.#internal = initial;
		this.#open = open;
		this.#controlled = controlled;
		this.#write = write;
		this.#notify = notify;
	}

	get current(): boolean {
		return this.#controlled() ? Boolean(this.#open()) : (this.#open() ?? this.#internal);
	}

	set(next: boolean) {
		if (next === this.current) return;
		if (!this.#controlled()) {
			this.#internal = next;
			this.#write(next);
		}
		this.#notify()?.(next);
	}
}
