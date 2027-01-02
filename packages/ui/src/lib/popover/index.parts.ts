// Namespace parts for <Popover.Root>, <Popover.Content>, etc.
export { default as Root } from './root/popover-root.svelte';
// `Content` comes from `./content/index.js`, which gives the panel its modal behaviors (see
// `./content/modal.ts`).
export { PopoverContent as Content } from './content/index.js';
export { default as Trigger } from './trigger/popover-trigger.svelte';
export { default as Overlay } from './overlay/popover-overlay.svelte';
