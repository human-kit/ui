// Namespace parts for <AlertDialog.Root>, <AlertDialog.Content>, etc.
// The parts with no behaviour of their own are the ones of Dialog.
export { default as Root } from './root/alert-dialog-root.svelte';
export {
	DialogTrigger as Trigger,
	DialogPortal as Portal,
	DialogOverlay as Overlay,
	DialogTitle as Title,
	DialogDescription as Description
} from '../dialog/index.js';
export { default as Content } from './content/alert-dialog-content.svelte';
export { default as Cancel } from './cancel/alert-dialog-cancel.svelte';
export { default as Action } from './action/alert-dialog-action.svelte';
