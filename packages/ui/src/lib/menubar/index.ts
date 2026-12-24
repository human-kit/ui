import type { ComponentProps } from 'svelte';
import type MenubarRootComponent from './root/menubar-root.svelte';
import type MenubarMenuComponent from './menu/menubar-menu.svelte';
import type MenubarTriggerComponent from './trigger/menubar-trigger.svelte';
import type MenubarContentComponent from './content/menubar-content.svelte';

// Namespace export for component composition: <Menubar.Root>, <Menubar.Menu>, etc.
export * as Menubar from './index.parts.js';

// Direct named exports for individual imports. The parts in a panel are the parts of Menu:
// import them as MenuItem, MenuSeparator and so on.
export { default as MenubarRoot } from './root/menubar-root.svelte';
export { default as MenubarMenu } from './menu/menubar-menu.svelte';
export { default as MenubarTrigger } from './trigger/menubar-trigger.svelte';
export { default as MenubarContent } from './content/menubar-content.svelte';
export type MenubarRootProps = ComponentProps<typeof MenubarRootComponent>;
export type MenubarMenuProps = ComponentProps<typeof MenubarMenuComponent>;
export type MenubarTriggerProps = ComponentProps<typeof MenubarTriggerComponent>;
export type MenubarContentProps = ComponentProps<typeof MenubarContentComponent>;

export type {
	MenubarChangeDetails,
	MenubarChangeReason,
	MenubarOrientation,
	MenubarValue
} from './root/context.svelte.js';

// Default export as namespace object
import * as MenubarParts from './index.parts.js';
export default MenubarParts;
