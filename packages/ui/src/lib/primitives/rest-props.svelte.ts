/* eslint-disable svelte/prefer-svelte-reactivity --
   Bookkeeping that nothing renders: the effect that calls `syncRest` tracks the props. */
import { on } from 'svelte/events';

/**
 * The props that a part passes on to its element, applied by hand instead of with a spread.
 *
 * A spread (`<button {...restProps}>`) makes Svelte set every attribute and handler of the
 * element through one object that it diffs on each change, and it brings a large part of the
 * runtime of Svelte into the bundle (class and style handling, `<select>` bindings, attachment
 * blocks). The parts that a page mounts by the hundred (a button, a toggle, a tab) render their
 * element without a spread on the client, and call `syncRest` from the template effect that sets
 * their other attributes: no effect or block per element, and nothing to do for an element that
 * gets no extra prop at all. The server still renders a spread (see `serverRest`).
 *
 * The rules follow the spread of Svelte: `null` and `undefined` remove the attribute, a string
 * is set as an attribute, another value goes to the property of the same name when the element
 * has a setter for it (`hidden`, `inert`, `tabIndex`...), an `on*` function is a listener (added
 * with `on` of `svelte/events`, so it keeps its order with the handlers that Svelte delegates;
 * an `on*capture` name listens in the capture phase), and an `{@attach}` runs as an attachment.
 */

type Applied = { value: unknown; stop: (() => void) | null };

/** The object that holds what `syncRest` applied: a field on the state of the part. */
export type RestOwner = { rest: Map<string | symbol, Applied> | null };

// The key of an `{@attach}` passed to a component is a symbol with this description.
const ATTACHMENT = '@attach';

// The properties with a setter, by lower-case name, per prototype: `tabindex` finds `tabIndex`.
const settersByPrototype = new WeakMap<object, Map<string, string>>();

function propertyFor(element: Element, name: string): string | undefined {
	if (name.includes('-')) return undefined;
	const prototype = Object.getPrototypeOf(element) as object;
	let setters = settersByPrototype.get(prototype);
	if (!setters) {
		setters = new Map();
		for (
			let p: object | null = prototype;
			p && p !== Object.prototype;
			p = Object.getPrototypeOf(p)
		) {
			for (const [key, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(p))) {
				const lower = key.toLowerCase();
				if (descriptor.set && !setters.has(lower)) setters.set(lower, key);
			}
		}
		settersByPrototype.set(prototype, setters);
	}
	return setters.get(name.toLowerCase());
}

function setAttribute(element: Element, name: string, value: unknown) {
	if (value == null || typeof value === 'function') {
		element.removeAttribute(name);
		return;
	}
	if (name === 'autofocus' && value) {
		// Svelte focuses the element itself: the browser autofocuses only on page load.
		queueMicrotask(() => (element as HTMLElement).focus());
	}
	const property = typeof value === 'string' ? undefined : propertyFor(element, name);
	if (property) {
		(element as unknown as Record<string, unknown>)[property] = value;
	} else {
		element.setAttribute(name, String(value));
	}
}

function apply(element: Element, key: string | symbol, entry: Applied) {
	const value = entry.value;
	if (typeof key === 'symbol') {
		if (key.description === ATTACHMENT && typeof value === 'function') {
			entry.stop = $effect.root(() => {
				$effect(() => (value as (element: Element) => void | (() => void))(element));
			});
		}
		return;
	}
	if (key.startsWith('on') && typeof value === 'function') {
		let type = key.slice(2);
		const capture =
			type.endsWith('capture') && type !== 'gotpointercapture' && type !== 'lostpointercapture';
		if (capture) type = type.slice(0, -7);
		// The listener reads the entry, so a new handler under the same name needs no new listener.
		entry.stop = on(
			element,
			type,
			function (this: Element, event: Event) {
				(entry.value as (event: Event) => void).call(this, event);
			},
			{ capture }
		);
		return;
	}
	setAttribute(element, key, value);
}

function remove(element: Element, key: string | symbol, entry: Applied) {
	if (entry.stop) {
		entry.stop();
		entry.stop = null;
	} else if (typeof key === 'string') {
		element.removeAttribute(key);
	}
}

/**
 * Applies the props of `props` that `own` does not name to `element`, and removes the ones that
 * went away since the last call. Read inside an effect, it tracks the names and the values.
 */
export function syncRest(
	owner: RestOwner,
	element: Element,
	props: Record<string | symbol, unknown>,
	own: ReadonlySet<string | symbol>
) {
	let applied = owner.rest;
	if (applied) {
		for (const [key, entry] of applied) {
			if (!(key in props)) {
				remove(element, key, entry);
				applied.delete(key);
			}
		}
	}
	for (const key of Reflect.ownKeys(props)) {
		if (own.has(key)) continue;
		const value = props[key];
		const entry = applied?.get(key);
		if (entry) {
			if (entry.value === value) continue;
			// A handler that stays a handler only needs the new function.
			if (
				typeof key === 'string' &&
				key.startsWith('on') &&
				entry.stop &&
				typeof value === 'function' &&
				typeof entry.value === 'function'
			) {
				entry.value = value;
				continue;
			}
			remove(element, key, entry);
			entry.value = value;
			apply(element, key, entry);
		} else {
			const created: Applied = { value, stop: null };
			(applied ??= owner.rest = new Map()).set(key, created);
			apply(element, key, created);
		}
	}
}

/**
 * Stops the listeners and the attachments that `syncRest` added, for an element that goes away:
 * an attachment has a cleanup to run, and it lives in an effect root of its own.
 */
export function stopRest(owner: RestOwner) {
	const applied = owner.rest;
	if (!applied) return;
	owner.rest = null;
	for (const entry of applied.values()) entry.stop?.();
}

/** The props of `props` that `own` does not name, for the spread that the server renders. */
export function serverRest(
	props: Record<string, unknown>,
	own: ReadonlySet<string | symbol>
): Record<string, unknown> {
	const rest: Record<string, unknown> = {};
	for (const key of Object.keys(props)) {
		if (!own.has(key)) rest[key] = props[key];
	}
	return rest;
}
