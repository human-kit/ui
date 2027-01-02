/**
 * Popover layer helpers, backed by the unified layer stack. A popover is only
 * "topmost" when no other dismissable layer (another popover, a menu, or a
 * dialog opened after it) sits above it — so dismissing a nested layer never
 * also closes its ancestors, across component kinds.
 */

import {
	pushLayer,
	removeLayer,
	isTopmostLayer,
	type CloseRequest
} from '../../primitives/layer-stack.js';

export function pushPopoverLayer(closeRequest?: CloseRequest): symbol {
	return pushLayer('popover', undefined, closeRequest);
}

export function removePopoverLayer(id: symbol): void {
	removeLayer(id);
}

export function isTopmostPopover(id: symbol): boolean {
	return isTopmostLayer(id);
}
