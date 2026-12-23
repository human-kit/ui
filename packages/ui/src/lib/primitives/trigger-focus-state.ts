import { FOCUSABLE_SELECTOR } from './focus-trap.js';
import { focusWithModality, resolveCloseInteractionModality } from './input-modality.js';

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
 * Whether the last interaction left the focus on nothing: the body, or no element at all.
 *
 * An outside press on a heading, on a paragraph or on the background moves the focus to the
 * body, and a keyboard user then has nowhere to continue from — Space and Enter open nothing.
 * The focus returns to the trigger in that case, and only in that case: a press on a button or
 * an input keeps the focus the user just gave it.
 */
export function focusFellToBody(): boolean {
	const active = document.activeElement;
	return !active || active === document.body || active === document.documentElement;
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

/**
 * Whether a press is on a control. Safari gives the focus to no button and no link on a press, thus
 * the body has it there, as after a press on nothing. The focus stays there too: a return to the
 * trigger one frame later closed the non-modal popover that the same press had just opened.
 */
function isPressOnControl(event: Event | undefined): boolean {
	const target = event?.target;
	const control = target instanceof Element && target.closest(FOCUSABLE_SELECTOR);
	return !!control && !control.matches(':disabled');
}

export type ApplyTriggerCloseFocusStateOptions = {
	/**
	 * Whether the close reason returns the focus to the trigger on its own. An outside press
	 * never does, and it is handled here: the focus returns only when the press left it on
	 * nothing.
	 */
	refocus: boolean;
};

export function applyTriggerCloseFocusState(
	trigger: HTMLElement,
	reason: string,
	event: Event | undefined,
	options: ApplyTriggerCloseFocusStateOptions
) {
	const closeModality = resolveCloseInteractionModality(reason, event);
	// An outside press returns the focus only when it fell to the body, which `canReturnFocusTo`
	// already requires, and the press was on nothing.
	const returns = reason === 'outside-press' ? !isPressOnControl(event) : options.refocus;
	if (returns && canReturnFocusTo(trigger)) {
		focusWithModality(trigger, closeModality);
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
