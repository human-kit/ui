import { shouldShowFocusVisible, trackInteractionModality } from './input-modality.js';
import { followFocusVisible } from './focus-visible.svelte.js';

// Interaction flags in one signal. Buttons are the most mounted part of the library (every tab,
// trigger and stepper is one), and a signal per flag per button is memory and mount time that
// buys nothing until the user interacts.
export const HOVERED = 1;
export const PRESSED = 2;
export const FOCUSED = 4;
export const FOCUS_VISIBLE = 8;

function keyOf(event: KeyboardEvent): 'Enter' | 'Space' | null {
	if (event.key === 'Enter') return 'Enter';
	if (event.key === ' ' || event.key === 'Spacebar') return 'Space';
	return null;
}

function crossesBoundary(event: PointerEvent): boolean {
	const related = event.relatedTarget as Node | null;
	return !related || !(event.currentTarget as Node).contains(related);
}

/**
 * The hover, press and focus state of a button, as `Button.Root` tracks it. Shared with the parts
 * that render their own `<button>` instead of a `Button.Root`, to save a component per button.
 *
 * Listens through `update`, which a component calls from the one handler that it gives to every
 * event of the button. Svelte delegates all of them to a listener at the root of the app; the
 * `enter`/`leave` and `focus`/`blur` pairs it cannot delegate are read from `over`/`out` and
 * `focusin`/`focusout`.
 */
export abstract class ButtonInteractionBase {
	/**
	 * The `HOVERED`, `PRESSED`, `FOCUSED` and `FOCUS_VISIBLE` bits. The subclass stores them:
	 * `ButtonInteraction` in a signal, `Button.Root` in a plain field that it applies itself.
	 */
	abstract flags: number;
	// Not reactive: nothing renders the key, only the handlers compare it.
	#pressedKey: 'Enter' | 'Space' | null = null;
	#stopFocusVisible: (() => void) | null = null;

	/**
	 * Updates the flags for an event of the button. A `blocked` button (pending or disabled) shows no
	 * hover or press, and its activation events are prevented: the caller then reads
	 * `defaultPrevented` and does not call the handler of the consumer.
	 *
	 * @param listener The handler of the component: it gets the `pointercancel` of a press.
	 */
	update(event: Event, blocked: boolean, listener: (event: Event) => void) {
		const button = event.currentTarget as HTMLButtonElement;
		let next = this.flags;
		switch (event.type) {
			case 'click':
				if ((event as MouseEvent).detail > 0) trackInteractionModality(event, button);
				// `disabled` matters here only in the focusable case: a natively disabled button
				// never dispatches a click at all.
				if (blocked) {
					event.preventDefault();
					next &= ~(HOVERED | PRESSED);
					this.#pressedKey = null;
				}
				break;
			case 'keydown':
			case 'keyup': {
				const keyboard = event as KeyboardEvent;
				const key = keyOf(keyboard);
				if (!key) break;
				trackInteractionModality(event, button);
				next =
					next & FOCUSED || shouldShowFocusVisible(button)
						? next | FOCUS_VISIBLE
						: next & ~FOCUS_VISIBLE;
				if (blocked) {
					event.preventDefault();
					next &= ~(HOVERED | PRESSED);
					this.#pressedKey = null;
				} else if (event.type === 'keydown') {
					if (!(keyboard.repeat && next & PRESSED && this.#pressedKey === key)) {
						next |= PRESSED;
						this.#pressedKey = key;
					}
				} else if (this.#pressedKey === key) {
					next &= ~PRESSED;
					this.#pressedKey = null;
				}
				break;
			}
			case 'pointerdown':
			case 'mousedown':
				trackInteractionModality(event, button);
				next &= ~FOCUS_VISIBLE;
				if (blocked) {
					event.preventDefault();
					next &= ~(HOVERED | PRESSED);
					this.#pressedKey = null;
				} else if ((event as MouseEvent).button === 0) {
					next |= PRESSED;
					this.#pressedKey = null;
					if (event.type === 'pointerdown') {
						// A cancelled pointer (a scroll that takes over a touch) ends the press.
						// Listened for the press only, rather than on every button for the life of
						// the page.
						button.addEventListener('pointercancel', listener, { once: true });
					}
				}
				break;
			case 'pointerup':
			case 'mouseup':
				if ((event as MouseEvent).button === 0 && this.#pressedKey === null) next &= ~PRESSED;
				break;
			case 'pointercancel':
				next &= ~PRESSED;
				this.#pressedKey = null;
				break;
			case 'pointerover': {
				const pointer = event as PointerEvent;
				if (!crossesBoundary(pointer)) break;
				// The pointer enters the button.
				if (blocked) {
					next &= ~HOVERED;
				} else {
					next |= HOVERED;
					if ((pointer.buttons & 1) === 1 && this.#pressedKey === null) next |= PRESSED;
				}
				break;
			}
			case 'pointerout':
				if (!crossesBoundary(event as PointerEvent)) break;
				// The pointer leaves the button.
				next &= ~HOVERED;
				if (this.#pressedKey === null) next &= ~PRESSED;
				break;
			case 'focusin':
				if (event.target !== button) break;
				next = shouldShowFocusVisible(button)
					? next | FOCUSED | FOCUS_VISIBLE
					: (next | FOCUSED) & ~FOCUS_VISIBLE;
				// The focus ring must appear when a pointer press is followed by a key press, and the
				// modality alone changes there — no focus event fires to re-read it. The callback
				// exists only while the button has the focus.
				this.#stopFocusVisible?.();
				this.#stopFocusVisible = followFocusVisible(button, (visible) => {
					this.flags = visible ? this.flags | FOCUS_VISIBLE : this.flags & ~FOCUS_VISIBLE;
				});
				break;
			case 'focusout':
				if (event.target !== button) break;
				this.#stopFocusVisible?.();
				this.#stopFocusVisible = null;
				next &= ~(FOCUSED | FOCUS_VISIBLE | HOVERED | PRESSED);
				this.#pressedKey = null;
				break;
		}
		if (next !== this.flags) this.flags = next;
	}
}

/** The interaction state with its flags in a signal, for a part whose template reads them. */
export class ButtonInteraction extends ButtonInteractionBase {
	flags = $state(0);
}

// The events that a component gives to its one handler (`onclick={handleEvent}`...). On an
// element that also spreads the props of the consumer, the handler of the component replaces the
// one of the consumer, so the component calls it.
const FORWARDED_EVENTS = new Set([
	'click',
	'keydown',
	'keyup',
	'pointerdown',
	'pointerup',
	'pointerover',
	'pointerout',
	'mousedown',
	'mouseup',
	'focusin',
	'focusout'
]);
/**
 * The props of the handlers that `forwardButtonEvent` calls: an element that applies the props of
 * the consumer by hand (see `syncRest`) leaves these out, or they would run twice.
 */
// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a constant, never changed.
export const BUTTON_EVENT_PROPS: ReadonlySet<string | symbol> = new Set(
	Array.from(FORWARDED_EVENTS, (type) => `on${type}`)
);
// The activations that a blocked button prevents; the consumer does not see them, as with
// `Button.Root`.
const ACTIVATION_EVENTS = new Set(['click', 'keydown', 'keyup', 'pointerdown', 'mousedown']);

/**
 * Calls the handler that the consumer gave in `props` for the event, as `Button.Root` does: not
 * for an activation that the button prevented, and not for an event that the component does not
 * take over (a `pointercancel` reaches the consumer through the spread).
 */
export function forwardButtonEvent(props: Record<string, unknown>, event: Event) {
	if (!FORWARDED_EVENTS.has(event.type)) return;
	if (event.defaultPrevented && ACTIVATION_EVENTS.has(event.type)) return;
	const handler = props[`on${event.type}`];
	if (typeof handler === 'function') handler.call(event.currentTarget, event);
}
