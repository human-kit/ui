/**
 * A `Set` and a `Map` that Svelte tracks as a whole: a read (`has`, `get`, `size`, iteration)
 * depends on one version signal, and a change bumps it.
 *
 * The reactive collections of `svelte/reactivity` track each key apart, at the cost of a signal
 * per key and of their code in every bundle. The collections of the library that need tracking
 * at all (the disabled keys of a list, the labels and the visible items of a combobox) change
 * seldom, or all at once, and are read as a whole: one signal does the same job, smaller.
 *
 * Both start empty: the native constructor would add the initial entries before the signal
 * exists.
 */
export class VersionedSet<T> extends Set<T> {
	#version = $state(0);
	// The count behind the signal: a change sets it without reading it, thus without making the
	// effect that writes depend on the collection.
	#changes = 0;

	override has(value: T) {
		void this.#version;
		return super.has(value);
	}
	override get size() {
		void this.#version;
		return super.size;
	}
	override forEach(callback: (value: T, key: T, set: Set<T>) => void, thisArg?: unknown) {
		void this.#version;
		super.forEach(callback, thisArg);
	}
	override values() {
		void this.#version;
		return super.values();
	}
	override keys() {
		void this.#version;
		return super.keys();
	}
	override entries() {
		void this.#version;
		return super.entries();
	}
	override [Symbol.iterator]() {
		void this.#version;
		return super[Symbol.iterator]();
	}

	override add(value: T) {
		if (!super.has(value)) {
			super.add(value);
			this.#version = ++this.#changes;
		}
		return this;
	}
	override delete(value: T) {
		const deleted = super.delete(value);
		if (deleted) this.#version = ++this.#changes;
		return deleted;
	}
	override clear() {
		if (super.size === 0) return;
		super.clear();
		this.#version = ++this.#changes;
	}
}

export class VersionedMap<K, V> extends Map<K, V> {
	#version = $state(0);
	// The count behind the signal: a change sets it without reading it, thus without making the
	// effect that writes depend on the collection.
	#changes = 0;

	override has(key: K) {
		void this.#version;
		return super.has(key);
	}
	override get(key: K) {
		void this.#version;
		return super.get(key);
	}
	override get size() {
		void this.#version;
		return super.size;
	}
	override forEach(callback: (value: V, key: K, map: Map<K, V>) => void, thisArg?: unknown) {
		void this.#version;
		super.forEach(callback, thisArg);
	}
	override values() {
		void this.#version;
		return super.values();
	}
	override keys() {
		void this.#version;
		return super.keys();
	}
	override entries() {
		void this.#version;
		return super.entries();
	}
	override [Symbol.iterator]() {
		void this.#version;
		return super[Symbol.iterator]();
	}

	override set(key: K, value: V) {
		if (!super.has(key) || super.get(key) !== value) {
			super.set(key, value);
			this.#version = ++this.#changes;
		}
		return this;
	}
	override delete(key: K) {
		const deleted = super.delete(key);
		if (deleted) this.#version = ++this.#changes;
		return deleted;
	}
	override clear() {
		if (super.size === 0) return;
		super.clear();
		this.#version = ++this.#changes;
	}
}
