import { getContext, setContext } from 'svelte';
import type { AlertDialogState } from '../types.js';

export type AlertDialogContext = Omit<AlertDialogState, 'open'> & {
	/** The button that holds the action that runs. */
	readonly running: object | null;
	/** The button that takes the focus when the dialog opens. */
	cancel: HTMLElement | null;
	/** Forgets the action and its error. */
	reset: () => void;
	/** Runs `action`, then closes the dialog. */
	run: (button: object, action: (() => unknown) | undefined, event?: Event) => void;
};

const KEY = Symbol('alert-dialog');

export const setAlertDialogContext = (context: AlertDialogContext) => setContext(KEY, context);

export function getAlertDialogContext(part: string): AlertDialogContext {
	const context = getContext<AlertDialogContext | undefined>(KEY);
	if (!context) throw new Error(`AlertDialog.${part} must be used inside an AlertDialog.Root`);
	return context;
}
