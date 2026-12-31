/**
 * The events of every tooltip trigger, read by one set of listeners per document.
 *
 * A trigger used to get five listeners of its own (`pointerenter`, `pointerleave`, `pointerdown`,
 * `focus`, `blur`) and one more for the long press. A toolbar of icon buttons with a tooltip each
 * paid six listeners per button, for events that come one at a time. The listeners here are on
 * the document, in the capture phase: the capture phase reaches the document also for the events
 * that do not bubble, thus `pointerenter`, `pointerleave`, `focus` and `blur` arrive with the
 * trigger as their target, exactly as they did on the trigger.
 */

import { on } from 'svelte/events';

export type TriggerHandlers = {
	pointerEnter: (event: PointerEvent) => void;
	pointerLeave: (event: PointerEvent) => void;
	/** For a `pointerdown` on the trigger or on an element inside it. */
	pointerDown: (event: PointerEvent) => void;
	focus: (event: FocusEvent, trigger: HTMLElement) => void;
	blur: (event: FocusEvent) => void;
};

// Usually one tooltip per trigger; an array when more than one describe the same element.
const triggers = new WeakMap<Element, TriggerHandlers | TriggerHandlers[]>();
const listening = new WeakSet<Document>();

// The target as the trigger saw it. At the document, a target inside a shadow root reads as its
// host; the path still names the element.
function originalTarget(event: Event): EventTarget | null {
	const target = event.target;
	return target instanceof Element && target.shadowRoot !== null
		? (event.composedPath()[0] ?? target)
		: target;
}

function each(target: EventTarget | null, run: (handlers: TriggerHandlers) => void) {
	if (!(target instanceof Element)) return;
	const entry = triggers.get(target);
	if (entry === undefined) return;
	if (Array.isArray(entry)) entry.slice().forEach(run);
	else run(entry);
}

function onPointerEnter(event: Event) {
	each(originalTarget(event), (handlers) => handlers.pointerEnter(event as PointerEvent));
}

function onPointerLeave(event: Event) {
	each(originalTarget(event), (handlers) => handlers.pointerLeave(event as PointerEvent));
}

function onPointerDown(event: Event) {
	// The press can start on an element inside the trigger: every trigger it is inside of gets it,
	// as each got the bubbling event before.
	const target = originalTarget(event);
	let node: Node | null = target instanceof Element ? target : null;
	while (node !== null) {
		each(node, (handlers) => handlers.pointerDown(event as PointerEvent));
		// Up through a shadow root to its host too: the bubbling event crossed it.
		node = node.parentNode instanceof ShadowRoot ? node.parentNode.host : node.parentNode;
	}
}

function onFocus(event: Event) {
	const target = originalTarget(event);
	each(target, (handlers) => handlers.focus(event as FocusEvent, target as HTMLElement));
}

function onBlur(event: Event) {
	each(originalTarget(event), (handlers) => handlers.blur(event as FocusEvent));
}

function listen(document: Document) {
	if (listening.has(document)) return;
	listening.add(document);
	// Never removed: five listeners per document, whatever the number of tooltips.
	document.addEventListener('pointerenter', onPointerEnter, true);
	document.addEventListener('pointerleave', onPointerLeave, true);
	document.addEventListener('pointerdown', onPointerDown, true);
	document.addEventListener('focus', onFocus, true);
	// `on`: Chromium sends `blur` while Svelte takes the focused trigger out, and only `on` runs
	// the handler outside of that update, where it can change state. Not for the pointer events:
	// `on` adds their listeners a microtask later.
	on(document, 'blur', onBlur, { capture: true });
}

/** Gives the events of `trigger` to `handlers` until the returned function runs. */
export function observeTrigger(trigger: HTMLElement, handlers: TriggerHandlers): () => void {
	listen(trigger.ownerDocument);
	const entry = triggers.get(trigger);
	if (entry === undefined) triggers.set(trigger, handlers);
	else if (Array.isArray(entry)) entry.push(handlers);
	else triggers.set(trigger, [entry, handlers]);

	return () => {
		const current = triggers.get(trigger);
		if (current === handlers) {
			triggers.delete(trigger);
		} else if (Array.isArray(current)) {
			const rest = current.filter((item) => item !== handlers);
			if (rest.length === 0) triggers.delete(trigger);
			else triggers.set(trigger, rest.length === 1 ? rest[0] : rest);
		}
	};
}
