import { untrack } from 'svelte';
import { browser } from '../internal/environment.js';

/**
 * A bindable prop that the component also writes: the value, the open state, the selection.
 *
 * Without a binding, Svelte keeps a write only until it reads the prop of the parent again. With a
 * spread that occurs when any prop of the object changes: `<Input {...props} />` lost the text of
 * the user when `props.disabled` changed. This keeps the write until the parent passes a different
 * value. With a binding, the parent has the value, as before.
 */
export type KeptProp<T> = { value: T };

export type CompareGiven<T> = (first: T) => (next: T) => boolean;

/** Whether the parent binds the prop: it then has each value that the component writes. */
export const isBound = (props: object, key: string) =>
	untrack(() => !!Object.getOwnPropertyDescriptor(props, key)?.set);

/**
 * For a derived of a prop that takes an object. A parent that writes `value={['one']}` gives a new
 * array each time, and a component that follows it loses what the user did. A new object with the
 * content of the last one is no change here: the function gives the last one again. It compares
 * only when the object is a different one, and never with a binding: a parent that writes the
 * first content there takes a change of the user back.
 */
export function givenValue<T>(props: object, key: string, compare?: CompareGiven<T>): () => T {
	const read = () => (props as Record<string, T>)[key];
	if (!compare || isBound(props, key)) return read;
	let seen = untrack(read);
	let last = seen;
	const isSame = untrack(() => compare(seen));
	return () => {
		const next = read();
		if (next !== seen) {
			seen = next;
			if (!untrack(() => isSame(next))) last = next;
		}
		return last;
	};
}

/**
 * @param objects `[rest.valueOf(), rest]`. The compiler of Svelte writes the props object of the
 * component for the first one, and the rest proxy, which hides the props that the component names,
 * for the second one.
 * @param key The name of the prop.
 * @param get Reads the prop that the component destructured.
 * @param set Writes that prop.
 * @param compare For a value that is an object: gets the first value, and gives a function that
 * tells whether a new object has the content of the one before. See `givenValue`.
 */
export function keptProp<T>(
	objects: () => [props: object, rest: object],
	key: string,
	get: () => T,
	set: (value: T) => unknown,
	compare?: CompareGiven<T | undefined>
): KeptProp<T> {
	const [props, rest] = objects();
	// The server makes one pass, and it remembers a derived from its first read. And if a version of
	// Svelte gives the rest proxy for the two objects, the parent cannot be read apart: a component
	// that forgets a write is better than one that ignores its parent.
	const isDirect = !browser || props === rest || isBound(props, key);
	if (isDirect) {
		return {
			get value() {
				return get();
			},
			set value(next) {
				set(next);
			}
		};
	}

	// The first derived stops a change that gives the same value.
	const given = $derived.by(givenValue<T | undefined>(props, key, compare));
	let own = $derived(given === undefined ? untrack(get) : given);
	return {
		get value() {
			return own;
		},
		set value(next) {
			// The prop of Svelte also needs the last value of the parent before a write: it would take it
			// at its next read, and the write would be lost.
			untrack(get);
			set(next);
			untrack(() => {
				// The parent can have a new value of its own, from a callback just before this. A read
				// takes it first: without it, Svelte does not tell `own` about the next one.
				void own;
				// Not `get()`: Svelte gives a deep proxy of an array or an object that a component writes
				// in a prop with no binding. Each read of a long list then goes through that proxy.
				own = next;
			});
		}
	};
}
