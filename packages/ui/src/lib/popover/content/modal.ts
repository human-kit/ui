import type { ActionReturn } from 'svelte/action';
import type { FocusTrapOptions } from '../../primitives/focus-trap.js';

/** The behaviors that only a modal popover needs: they keep the user in the panel. */
export type ModalActions = {
	focusTrap: (
		node: HTMLElement,
		options: FocusTrapOptions
	) => ActionReturn<FocusTrapOptions> | void;
	scrollLock: (node: HTMLElement, enabled: boolean) => ActionReturn<boolean> | void;
	ariaHideOutside: (node: HTMLElement, enabled: boolean) => ActionReturn<boolean> | void;
};

const none = () => {};

/**
 * The modal behaviors of the panel. They do nothing until an app imports a popover that can be
 * modal (`Popover.Content`, which the popovers of Select and the pickers use): its entry puts
 * them here (see `./index.ts`).
 *
 * A popover that is never modal, as the one of a combobox, renders the same panel without them,
 * thus its app does not carry the focus trap, the scroll lock and the code that hides the page
 * from a screen reader. A `nonModal` prop cannot decide that: it is read at runtime, and the
 * three are imported when the panel is.
 */
export const modalActions: ModalActions = {
	focusTrap: none,
	scrollLock: none,
	ariaHideOutside: none
};
