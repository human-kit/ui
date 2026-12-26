import type { ComponentProps, Snippet } from 'svelte';
import type { DialogRoot, DialogContent } from '../dialog/index.js';
import type { ButtonRoot } from '../button/index.js';

/** The state and the functions that the `children` snippet of `AlertDialog.Root` receives. */
export type AlertDialogState = {
	/** The dialog is open. */
	readonly isOpen: boolean;
	/** An action runs. The dialog does not close until it ends. */
	readonly pending: boolean;
	/** What the last action threw. It is `null` when the next action starts or the dialog closes. */
	readonly error: unknown;
	open: () => void;
	/** Closes the dialog, also while an action runs. */
	close: () => void;
};

export type AlertDialogRootProps = Omit<ComponentProps<typeof DialogRoot>, 'children'> & {
	/** Holds the dialog open while your own code runs, for example a form. */
	pending?: boolean;
	/** The parts. The snippet receives `{ isOpen, pending, error, open, close }`. */
	children?: Snippet<[state: AlertDialogState]>;
};

export type AlertDialogContentProps = ComponentProps<typeof DialogContent> & {
	/** The element that gets the focus. By default it is `AlertDialog.Cancel`. */
	initialFocus?: HTMLElement | null;
};

type ButtonProps = ComponentProps<typeof ButtonRoot>;

export type AlertDialogCancelProps = Omit<ButtonProps, 'pending' | 'type'>;

export type AlertDialogActionProps = Omit<ButtonProps, 'pending'> & {
	/**
	 * What the button does. The dialog closes after it. When it returns a promise, the dialog stays
	 * open until the promise ends. The dialog stays open when it returns `false` or throws an error.
	 */
	onAction?: () => unknown;
};
