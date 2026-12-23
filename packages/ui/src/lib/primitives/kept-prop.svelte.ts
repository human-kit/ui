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

/**
 * @param objects `[rest.valueOf(), rest]`. The compiler of Svelte writes the props object of the
 * component for the first one, and the rest proxy, which hides the props that the component names,
 * for the second one.
 * @param key The name of the prop.
 * @param get Reads the prop that the component destructured.
 * @param set Writes that prop.
 */
export function keptProp<T>(
	objects: () => [props: object, rest: object],
	key: string,
	get: () => T,
	set: (value: T) => unknown
): KeptProp<T> {
	const [props, rest] = objects();
	// The server makes one pass, and it remembers a derived from its first read. And if a version of
	// Svelte gives the rest proxy for the two objects, the parent cannot be read apart: a component
	// that forgets a write is better than one that ignores its parent.
	const isDirect =
		!browser || props === rest || untrack(() => !!Object.getOwnPropertyDescriptor(props, key)?.set);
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
	const given = $derived((props as Record<string, T | undefined>)[key]);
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
				own = get();
			});
		}
	};
}
