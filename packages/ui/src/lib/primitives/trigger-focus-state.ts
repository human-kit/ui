import { hasLayerOpenedSince } from './layer-stack.js';
import { focusWithModality, resolveCloseInteractionModality } from './input-modality.js';
import { isInLeavingPanel, waitForPage } from './page-release.js';

/**
 * The focus state of a trigger after its floating panel closes.
 *
 * Shared by Popover and Menu, whose close reasons differ only in which of them return the
 * focus to the trigger. The rule for the attributes is the same for both: the trigger shows
 * `data-focused` and `data-focus-visible` only while it holds the focus. Written by hand for
 * a trigger that does not hold it, they would clear only on a blur of the trigger — and a
 * trigger that never took the focus never blurs.
 */

export function clearTriggerFocusState(trigger: HTMLElement) {
	delete trigger.dataset.focused;
	delete trigger.dataset.focusVisible;
}

/**
 * Whether the last interaction left the focus on nothing: the body, no element at all, or a modal
 * panel that closed.
 *
 * An outside press on a heading, on a paragraph or on the background moves the focus to the
 * body, and a keyboard user then has nowhere to continue from — Space and Enter open nothing.
 * The focus returns to the trigger in that case, and only in that case: a press on a button or
 * an input keeps the focus the user just gave it.
 */
export function focusFellToBody(): boolean {
	const active = document.activeElement;
	return (
		!active ||
		active === document.body ||
		active === document.documentElement ||
		isInLeavingPanel(active)
	);
}

/**
 * Whether the trigger can take the focus back after its panel closed: the focus is on nothing, or
 * already on the trigger.
 *
 * The return of the focus waits one frame, and a frame can last much longer than 16ms in a
 * background tab. A press in that time gives the focus to another control, such as the trigger of a
 * second menu. Taking the focus back then moved it out of the menu that the press just opened, and
 * that menu closed again at once.
 */
export function canReturnFocusTo(trigger: HTMLElement): boolean {
	if (focusFellToBody()) return true;
	const active = document.activeElement;
	return active instanceof Node && trigger.contains(active);
}

export type ApplyTriggerCloseFocusStateOptions = {
	/**
	 * Whether the close reason returns the focus to the trigger on its own. An outside press
	 * never does, and it is handled here: the focus returns only when the press left it on
	 * nothing.
	 */
	refocus: boolean;
	/** Return the focus with no scroll of the page. */
	preventScroll?: boolean;
};

export function applyTriggerCloseFocusState(
	trigger: HTMLElement,
	reason: string,
	event: Event | undefined,
	options: ApplyTriggerCloseFocusStateOptions
) {
	const apply = () =>
		applyTriggerCloseFocusState(trigger, reason, event, { ...options, preventScroll: true });
	if (waitForPage(trigger, apply)) return;
	const closeModality = resolveCloseInteractionModality(reason, event);
	// An outside press returns the focus only when it fell to the body, which `canReturnFocusTo`
	// already requires. Safari focuses no pressed button: when the press opened another layer, a
	// return to this trigger one frame later closed that layer at once.
	const returns =
		options.refocus || (reason === 'outside-press' && !(event && hasLayerOpenedSince(event)));
	if (returns && canReturnFocusTo(trigger)) {
		focusWithModality(trigger, closeModality, { preventScroll: options.preventScroll });
	}
	const holdsFocus = document.activeElement === trigger;
	if (holdsFocus) {
		trigger.dataset.focused = 'true';
	} else {
		delete trigger.dataset.focused;
	}
	if (holdsFocus && closeModality === 'keyboard') {
		trigger.dataset.focusVisible = 'true';
	} else {
		delete trigger.dataset.focusVisible;
	}
}

export function addTriggerBlurCleanup(trigger: HTMLElement, once = false) {
	const handleBlur = () => {
		clearTriggerFocusState(trigger);
		if (once) {
			trigger.removeEventListener('blur', handleBlur);
		}
	};

	trigger.addEventListener('blur', handleBlur);

	return () => {
		trigger.removeEventListener('blur', handleBlur);
	};
}
