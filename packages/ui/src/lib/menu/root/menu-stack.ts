/**
 * Menu layer helpers, backed by the unified layer stack. A menu (root or
 * submenu) is only "topmost" when no other dismissable layer — a deeper
 * submenu, a popover, or a dialog opened after it — sits above it.
 */

import {
	pushLayer,
	removeLayer,
	isTopmostLayer,
	takesEscape
} from '../../primitives/layer-stack.js';

export function pushMenuLayer(): symbol {
	return pushLayer('menu');
}

export function removeMenuLayer(id: symbol): void {
	removeLayer(id);
}

export function isTopmostMenu(id: symbol): boolean {
	return isTopmostLayer(id);
}

/** Whether the next `Escape` is for this menu (see `takesEscape`). */
export function isEscapeForMenu(id: symbol): boolean {
	return takesEscape(id);
}
