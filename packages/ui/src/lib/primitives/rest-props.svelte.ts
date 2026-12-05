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
 * has a writable one (`hidden`, `inert`, `tabIndex`...), an `on*` function is a listener (added
 * with `on` of `svelte/events`, so it keeps its order with the handlers that Svelte delegates;
 * an `on*capture` name listens in the capture phase), and an `{@attach}` runs as an attachment.
 */

// `stop` ends the listener or the attachment of the entry; an attribute has none.
type Applied = { value: unknown; stop?: (() => void) | null };

/** The object that holds what `syncRest` applied: a field on the state of the part. */
export type RestOwner = { rest: Map<string | symbol, Applied> | null };

function apply(element: Element, key: string | symbol, entry: Applied) {
	const value = entry.value;
	if (typeof key === 'symbol') {
		// The key of an `{@attach}` passed to a component is a symbol with this description.
		if (key.description === '@attach' && typeof value === 'function') {
			entry.stop = $effect.root(() => {
				$effect(() => (value as (element: Element) => void | (() => void))(element));
			});
		}
	} else if (typeof value === 'function' && key.startsWith('on')) {
		// `onclickcapture` listens in the capture phase; `ongotpointercapture` is an event.
		const capture = key.endsWith('capture') && !key.endsWith('pointercapture');
		// The listener reads the entry, so a new handler under the same name needs no new listener.
		entry.stop = on(
			element,
			key.slice(2, capture ? -7 : undefined),
			function (this: Element, event: Event) {
				(entry.value as (event: Event) => void).call(this, event);
			},
			{ capture }
		);
	} else if (value == null || typeof value === 'function') {
		element.removeAttribute(key);
	} else {
		// Svelte focuses the element itself: the browser autofocuses only on page load.
		if (key === 'autofocus' && value) queueMicrotask(() => (element as HTMLElement).focus());
		// Not a string: the property of the same name, whatever its case (`tabindex` is
		// `tabIndex`), when the element has one that takes it. Rare enough to look it up each time.
		if (typeof value !== 'string' && !key.includes('-')) {
			for (const property in element) {
				if (property.toLowerCase() !== key.toLowerCase()) continue;
				try {
					(element as unknown as Record<string, unknown>)[property] = value;
					return;
				} catch {
					// A property without a setter: the attribute, then.
					break;
				}
			}
		}
		element.setAttribute(key, String(value));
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
	const applied = owner.rest;
	applied?.forEach((entry, key) => {
		if (key in props) return;
		applied.delete(key);
		if (entry.stop) entry.stop();
		else if (typeof key === 'string') element.removeAttribute(key);
	});
	for (const key of Reflect.ownKeys(props)) {
		if (own.has(key)) continue;
		const value = props[key];
		let entry = applied?.get(key);
		if (entry) {
			if (entry.value === value) continue;
			entry.value = value;
			if (entry.stop) {
				// A handler that stays a handler only needs the new function.
				if (typeof key === 'string' && typeof value === 'function') continue;
				entry.stop();
				entry.stop = null;
			}
		} else {
			// The map comes with the first extra prop: most elements never get one.
			(owner.rest ??= new Map()).set(key, (entry = { value }));
		}
		apply(element, key, entry);
	}
}

/**
 * Stops the listeners and the attachments that `syncRest` added, for an element that goes away:
 * an attachment has a cleanup to run, and it lives in an effect root of its own.
 */
export function stopRest(owner: RestOwner) {
	owner.rest?.forEach((entry) => entry.stop?.());
	owner.rest = null;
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
