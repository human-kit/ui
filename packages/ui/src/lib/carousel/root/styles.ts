/**
 * The inline styles that the engine changes after the mount, on an element whose `style`
 * attribute the template sets. A new `style` prop replaces the whole attribute, thus the last
 * values are kept here to put them back.
 */
export class LiveStyles {
	#values: Record<string, string> = {};
	#cleared: readonly string[] = [];
	#element: HTMLElement | null = null;

	connect(element: HTMLElement | null) {
		this.#element = element;
		this.restore();
	}

	/** An empty value removes what was set here, and not a value of the consumer. */
	set(name: string, value: string) {
		if ((this.#values[name] ?? '') === value) return;
		if (value) this.#values[name] = value;
		else delete this.#values[name];
		this.#element?.style.setProperty(name, value);
	}

	/** Forgets a value, after the attribute that had it was replaced. */
	forget(name: string) {
		delete this.#values[name];
	}

	/** Removes properties of the attribute itself: the ones that only the first paint needs. */
	clear(names: readonly string[]) {
		this.#cleared = names;
		this.restore();
	}

	restore() {
		for (const name of this.#cleared) this.#element?.style.removeProperty(name);
		for (const name in this.#values) this.#element?.style.setProperty(name, this.#values[name]);
	}
}
