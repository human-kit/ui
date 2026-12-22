/**
 * The inline styles that the engine changes after the mount, on an element whose `style`
 * attribute the template sets. A new `style` prop replaces the whole attribute, thus the last
 * values are kept here to put them back.
 */
export class LiveStyles {
	#values: Record<string, string> = {};
	#element: HTMLElement | null = null;

	connect(element: HTMLElement | null) {
		this.#element = element;
		this.restore();
	}

	/** An empty value removes the property. */
	set(name: string, value: string) {
		if (this.#values[name] === value) return;
		this.#values[name] = value;
		this.#element?.style.setProperty(name, value);
	}

	restore() {
		for (const name in this.#values) this.#element?.style.setProperty(name, this.#values[name]);
	}
}
