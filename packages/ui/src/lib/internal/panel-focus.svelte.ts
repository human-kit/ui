import { focusFellToBody } from '../primitives/trigger-focus-state.js';
import { hasFocusWithin } from './focus-within.js';

/**
 * Keeps the focus in the open panel of a picker that becomes disabled. Its calendar is inert then,
 * and the browser takes the focus away from it. The panel gets the focus, as the focus trap does it
 * for a panel that has no control.
 */
export function keepFocusInPanel(isDisabled: () => boolean, panel: () => HTMLElement | null) {
	let hadFocus = false;
	// Before the calendar changes.
	$effect.pre(() => {
		hadFocus = isDisabled() && hasFocusWithin(panel());
	});
	$effect(() => {
		if (!isDisabled() || !hadFocus) return;
		if (!focusFellToBody() && !document.activeElement!.closest('[inert]')) return;
		const element = panel()!;
		element.tabIndex = -1;
		element.focus({ preventScroll: true });
	});
}
