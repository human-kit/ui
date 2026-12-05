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
 * Returns `true` when `props` has a name of `own` (see `syncOver`).
 */
export function syncRest(
	owner: RestOwner,
	element: Element,
	props: Record<string | symbol, unknown>,
	own: ReadonlySet<string | symbol>
): boolean {
	let named = false;
	const applied = owner.rest;
	applied?.forEach((entry, key) => {
		if (key in props) return;
		applied.delete(key);
		if (entry.stop) entry.stop();
		else if (typeof key === 'string') element.removeAttribute(key);
	});
	for (const key of Reflect.ownKeys(props)) {
		if (own.has(key)) {
			named = true;
			continue;
		}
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
	return named;
}

// An attribute of the part that a prop replaces: the attribute as `syncOver` left it, and the
// value of the part, which comes back when the prop goes.
type Over = { set: string | null; was: string | null };

/** The state of `syncOver`: a `RestOwner` with the attributes that props replace. */
export type OverOwner = RestOwner & { over?: Map<string, Over> | null };

/**
 * `syncRest`, for a part whose spread came after its own attributes: a prop named like an
 * attribute in `over` replaces it, as the spread did. The template of the part sets that
 * attribute again when its value changes, thus this runs after it, in the same effect, and
 * applies the prop again. A prop that goes away gives the attribute back its value of the part.
 * Nothing more to do while no prop has a name of `own`, which holds the names of `over`.
 */
export function syncOver(
	owner: OverOwner,
	element: Element,
	props: Record<string | symbol, unknown>,
	own: ReadonlySet<string | symbol>,
	over: ReadonlySet<string> = own as ReadonlySet<string>
) {
	const replaced = owner.over;
	if (!syncRest(owner, element, props, own) && !replaced) return;
	for (const name of over) {
		const now = element.getAttribute(name);
		let entry = replaced?.get(name);
		if (name in props) {
			const value = props[name];
			if (!entry) (owner.over ??= new Map()).set(name, (entry = { set: null, was: now }));
			// The template set it again since: that is the value of the part now.
			else if (now !== entry.set) entry.was = now;
			if (value == null) element.removeAttribute(name);
			else element.setAttribute(name, String(value));
			entry.set = element.getAttribute(name);
		} else if (entry) {
			replaced!.delete(name);
			const was = now === entry.set ? entry.was : now;
			if (was == null) element.removeAttribute(name);
			else element.setAttribute(name, was);
		}
	}
	if (!owner.over?.size) owner.over = null;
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
