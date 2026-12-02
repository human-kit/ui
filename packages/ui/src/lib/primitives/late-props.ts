/**
 * The props that reach an element after it mounted without a spread.
 *
 * The parts that a page mounts by the hundred (a button, a toggle, a tab) render a copy of their
 * element without `{...restProps}` when no prop is left to spread: a spread makes Svelte diff one
 * object of attributes and handlers on every change, and it was a fifth of the mount of a button.
 * Svelte cannot add a spread to an element that already exists, though, so a prop whose name
 * appears later (a parent spread that gains a key) would be lost. This applies those props by
 * hand, and removes them when their names go away again.
 *
 * The component reads `track` from an attribute of the element: the template effect that sets
 * the other attributes then also tracks the names and the values of the props, and no effect or
 * block is added per element. While the names are the ones of the mount, `track` only lists them.
 */
export class LateProps {
	#element: () => Element | null;
	#props: () => Record<string | symbol, unknown>;
	#known: ReadonlySet<string | symbol>;
	// The attributes and handlers that this applied, by prop name. Null until the first one.
	#applied: Map<string, unknown> | null = null;
	#listeners: Map<string, EventListener> | null = null;

	/**
	 * @param element The element, once it mounted.
	 * @param props The props that the copy without the spread does not render (`restProps`).
	 * @param known The names that the copy renders itself; the others are applied here.
	 */
	constructor(
		element: () => Element | null,
		props: () => Record<string | symbol, unknown>,
		known: ReadonlySet<string | symbol>
	) {
		this.#element = element;
		this.#props = props;
		this.#known = known;
	}

	/** Always `undefined`: read it from an attribute, as the value that the attribute does not get. */
	get track(): undefined {
		let late: string[] | null = null;
		for (const name of Reflect.ownKeys(this.#props())) {
			if (typeof name === 'string' && !this.#known.has(name)) (late ??= []).push(name);
		}
		if (late || this.#applied) this.#sync(late ?? []);
		return undefined;
	}

	#sync(names: string[]) {
		const element = this.#element();
		if (!element) return;
		const applied = (this.#applied ??= new Map());
		for (const [name, value] of applied) {
			if (!names.includes(name)) this.#remove(element, name, value);
		}
		for (const name of names) {
			const value = this.#props()[name];
			if (applied.has(name) && applied.get(name) === value) continue;
			if (applied.has(name)) this.#remove(element, name, applied.get(name));
			this.#apply(element, name, value);
		}
	}

	#apply(element: Element, name: string, value: unknown) {
		this.#applied!.set(name, value);
		if (name.startsWith('on') && typeof value === 'function') {
			const listener: EventListener = (event) => {
				(this.#applied!.get(name) as EventListener).call(element, event);
			};
			(this.#listeners ??= new Map()).set(name, listener);
			element.addEventListener(name.slice(2), listener);
			return;
		}
		if (value == null) {
			element.removeAttribute(name);
		} else if (typeof value === 'boolean' && !name.includes('-') && name in element) {
			// A boolean DOM property (`hidden`, `autofocus`...), the way Svelte sets it.
			(element as unknown as Record<string, boolean>)[name] = value;
		} else {
			element.setAttribute(name, String(value));
		}
	}

	#remove(element: Element, name: string, value: unknown) {
		this.#applied!.delete(name);
		const listener = this.#listeners?.get(name);
		if (listener) {
			this.#listeners!.delete(name);
			element.removeEventListener(name.slice(2), listener);
			return;
		}
		if (typeof value === 'boolean' && !name.includes('-') && name in element) {
			(element as unknown as Record<string, boolean>)[name] = false;
		} else {
			element.removeAttribute(name);
		}
	}
}
