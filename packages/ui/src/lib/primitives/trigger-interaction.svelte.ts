import {
	shouldShowFocusVisible,
	subscribeInputModality,
	trackInteractionModality
} from './input-modality.js';

type Handler = ((event: never) => void) | null | undefined;

/** The handlers that the interaction composes with the ones of the consumer. */
export type TriggerInteractionHandlers = {
	onclick: (event: MouseEvent) => void;
	onfocusin: (event: FocusEvent) => void;
	onfocusout: (event: FocusEvent) => void;
	onkeydown: (event: KeyboardEvent) => void;
	onkeyup: (event: KeyboardEvent) => void;
	onpointerdown: (event: PointerEvent) => void;
	onpointerup: (event: PointerEvent) => void;
	onpointerover: (event: PointerEvent) => void;
	onpointerout: (event: PointerEvent) => void;
	onmousedown: (event: MouseEvent) => void;
	onmouseover: (event: MouseEvent) => void;
	onmouseout: (event: MouseEvent) => void;
};

export type TriggerInteraction = {
	readonly hovered: boolean;
	readonly pressed: boolean;
	readonly focused: boolean;
	readonly focusVisible: boolean;
	/** Spread these on the element, after the props of the consumer. */
	readonly handlers: TriggerInteractionHandlers;
};

function pressKey(event: KeyboardEvent): 'Enter' | 'Space' | null {
	if (event.key === 'Enter') return 'Enter';
	if (event.key === ' ' || event.key === 'Spacebar') return 'Space';
	return null;
}

/**
 * The hover, press and focus state of a disclosure trigger, as `ButtonRoot` paints it
 * (`data-hovered`, `data-pressed`, `data-focused`, `data-focus-visible`), for the triggers that
 * need none of its other features (`pending`, `focusableWhenDisabled`, a render-state snippet).
 *
 * A page can have hundreds of these triggers. This makes no effect and no component: the trigger
 * renders its own element, and the handlers are delegated events (`focusin`, `mouseover`...), so
 * they add no listener per element. It subscribes to the input modality only while the element
 * has the focus.
 *
 * `options.external` gives the props of the consumer: each handler calls the handler of the
 * consumer with the same name after its own work, unless the trigger is disabled and the event
 * was a press.
 */
export function createTriggerInteraction(options: {
	disabled: () => boolean;
	element: () => HTMLElement | null;
	external: () => Record<string, unknown>;
}): TriggerInteraction {
	let hovered = $state(false);
	let pressed = $state(false);
	let focused = $state(false);
	let focusVisible = $state(false);
	let pressedKey: 'Enter' | 'Space' | null = null;
	let stopWatchingModality: (() => void) | null = null;

	function callExternal(name: keyof TriggerInteractionHandlers, event: Event) {
		(options.external()[name] as Handler)?.(event as never);
	}

	function clearInteraction() {
		hovered = false;
		pressed = false;
		pressedKey = null;
	}

	/** True when the pointer moved between the element and an element outside of it. */
	function crossesBoundary(event: MouseEvent): boolean {
		const related = event.relatedTarget as Node | null;
		return !related || !options.element()?.contains(related);
	}

	function stopWatching() {
		stopWatchingModality?.();
		stopWatchingModality = null;
	}

	/** The start of a press. It returns false when the trigger is disabled. */
	function startPointerPress(event: MouseEvent): boolean {
		trackInteractionModality(event, options.element());
		focusVisible = false;
		if (options.disabled()) {
			event.preventDefault();
			clearInteraction();
			return false;
		}
		if (event.button === 0) {
			pressed = true;
			pressedKey = null;
		}
		return true;
	}

	/** A key event of a press. It returns false when the trigger is disabled. */
	function trackKey(event: KeyboardEvent, key: 'Enter' | 'Space'): boolean {
		const element = options.element();
		trackInteractionModality(event, element);
		focusVisible = focused ? true : shouldShowFocusVisible(element);
		if (options.disabled()) {
			event.preventDefault();
			clearInteraction();
			return false;
		}
		return key !== null;
	}

	const handlers: TriggerInteractionHandlers = {
		onclick(event) {
			if (event.detail > 0) trackInteractionModality(event, options.element());
			callExternal('onclick', event);
		},
		onfocusin(event) {
			const element = options.element();
			focused = true;
			focusVisible = shouldShowFocusVisible(element);
			// A pointer press, then a key press, flips the modality with no focus event to re-read.
			stopWatching();
			stopWatchingModality = subscribeInputModality(() => {
				const current = options.element();
				if (!current?.isConnected) return stopWatching();
				focusVisible = shouldShowFocusVisible(current);
			});
			callExternal('onfocusin', event);
		},
		onfocusout(event) {
			stopWatching();
			focused = false;
			focusVisible = false;
			clearInteraction();
			callExternal('onfocusout', event);
		},
		onkeydown(event) {
			const key = pressKey(event);
			if (key) {
				if (!trackKey(event, key)) return;
				if (!(event.repeat && pressed && pressedKey === key)) {
					pressed = true;
					pressedKey = key;
				}
			}
			callExternal('onkeydown', event);
		},
		onkeyup(event) {
			const key = pressKey(event);
			if (key) {
				if (!trackKey(event, key)) return;
				if (pressedKey === key) {
					pressed = false;
					pressedKey = null;
				}
			}
			callExternal('onkeyup', event);
		},
		onpointerdown(event) {
			if (startPointerPress(event)) callExternal('onpointerdown', event);
		},
		onmousedown(event) {
			if (startPointerPress(event)) callExternal('onmousedown', event);
		},
		onpointerup(event) {
			if (event.button === 0) {
				pressed = false;
				pressedKey = null;
			}
			callExternal('onpointerup', event);
		},
		onpointerover(event) {
			// A press that left the element comes back pressed while the primary button is down.
			if (
				!options.disabled() &&
				crossesBoundary(event) &&
				(event.buttons & 1) === 1 &&
				pressedKey === null
			) {
				pressed = true;
			}
			callExternal('onpointerover', event);
		},
		onpointerout(event) {
			// A `pointercancel` is followed by a `pointerout`, which ends the press here.
			if (crossesBoundary(event) && pressedKey === null) pressed = false;
			callExternal('onpointerout', event);
		},
		onmouseover(event) {
			if (crossesBoundary(event)) hovered = !options.disabled();
			callExternal('onmouseover', event);
		},
		onmouseout(event) {
			if (crossesBoundary(event)) hovered = false;
			callExternal('onmouseout', event);
		}
	};

	return {
		get hovered() {
			return hovered && !options.disabled();
		},
		get pressed() {
			return pressed && !options.disabled();
		},
		get focused() {
			return focused;
		},
		get focusVisible() {
			return focusVisible && !options.disabled();
		},
		handlers
	};
}
