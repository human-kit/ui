import { getDialogPresenceContext } from '../dialog/root/presence-context.js';
import { getDrawerPresenceContext } from '../drawer/root/presence-context.js';

/**
 * Call at the setup of a component. The result tells whether the `Dialog` or the `Drawer` around
 * it plays its exit. Their portal removes all of its content at the end of that exit.
 */
export function trackLeavingLayer(): () => boolean {
	const dialog = getDialogPresenceContext();
	const drawer = getDrawerPresenceContext();
	return () => dialog?.state === 'closed' || drawer?.state === 'closed';
}
