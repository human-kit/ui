import PopoverPanel from './popover-content.svelte';
import { modalActions } from './modal.js';
import { focusTrap } from '../../primitives/focus-trap.js';
import { scrollLock } from '../../primitives/scroll-lock.js';
import { ariaHideOutside } from '../../primitives/aria-hide-outside.js';

Object.assign(modalActions, { focusTrap, scrollLock, ariaHideOutside });

/**
 * `Popover.Content`: the panel, with the behaviors of the modal mode (see `./modal.ts`).
 *
 * A function of its own rather than a re-export of the panel, so that a bundler keeps this
 * module, and the call above, wherever `Popover.Content` is used.
 */
export const PopoverContent = ((...args: Parameters<typeof PopoverPanel>) =>
	PopoverPanel(...args)) as typeof PopoverPanel;

export default PopoverContent;
