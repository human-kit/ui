export * as AlertDialog from './index.parts.js';
export { default as AlertDialogRoot } from './root/alert-dialog-root.svelte';
export { default as AlertDialogContent } from './content/alert-dialog-content.svelte';
export { default as AlertDialogCancel } from './cancel/alert-dialog-cancel.svelte';
export { default as AlertDialogAction } from './action/alert-dialog-action.svelte';
export {
	DialogTrigger as AlertDialogTrigger,
	DialogPortal as AlertDialogPortal,
	DialogOverlay as AlertDialogOverlay,
	DialogTitle as AlertDialogTitle,
	DialogDescription as AlertDialogDescription
} from '../dialog/index.js';
export type * from './types.js';
