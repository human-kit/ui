import type { ComponentProps } from 'svelte';
import type NavigationMenuRootComponent from './root/navigation-menu-root.svelte';
import type NavigationMenuListComponent from './list/navigation-menu-list.svelte';
import type NavigationMenuItemComponent from './item/navigation-menu-item.svelte';
import type NavigationMenuTriggerComponent from './trigger/navigation-menu-trigger.svelte';
import type NavigationMenuContentComponent from './content/navigation-menu-content.svelte';
import type NavigationMenuLinkComponent from './link/navigation-menu-link.svelte';
import type NavigationMenuViewportComponent from './viewport/navigation-menu-viewport.svelte';
import type NavigationMenuIndicatorComponent from './indicator/navigation-menu-indicator.svelte';

// Namespace export for component composition: <NavigationMenu.Root>, <NavigationMenu.List>, etc.
export * as NavigationMenu from './index.parts.js';

// Direct named exports for individual imports
export { default as NavigationMenuRoot } from './root/navigation-menu-root.svelte';
export { default as NavigationMenuList } from './list/navigation-menu-list.svelte';
export { default as NavigationMenuItem } from './item/navigation-menu-item.svelte';
export { default as NavigationMenuTrigger } from './trigger/navigation-menu-trigger.svelte';
export { default as NavigationMenuContent } from './content/navigation-menu-content.svelte';
export { default as NavigationMenuLink } from './link/navigation-menu-link.svelte';
export { default as NavigationMenuViewport } from './viewport/navigation-menu-viewport.svelte';
export { default as NavigationMenuIndicator } from './indicator/navigation-menu-indicator.svelte';
export type NavigationMenuRootProps = ComponentProps<typeof NavigationMenuRootComponent>;
export type NavigationMenuListProps = ComponentProps<typeof NavigationMenuListComponent>;
export type NavigationMenuItemProps = ComponentProps<typeof NavigationMenuItemComponent>;
export type NavigationMenuTriggerProps = ComponentProps<typeof NavigationMenuTriggerComponent>;
export type NavigationMenuContentProps = ComponentProps<typeof NavigationMenuContentComponent>;
export type NavigationMenuLinkProps = ComponentProps<typeof NavigationMenuLinkComponent>;
export type NavigationMenuViewportProps = ComponentProps<typeof NavigationMenuViewportComponent>;
export type NavigationMenuIndicatorProps = ComponentProps<typeof NavigationMenuIndicatorComponent>;

export type {
	NavigationMenuActivationDirection,
	NavigationMenuChangeDetails,
	NavigationMenuChangeReason,
	NavigationMenuOrientation,
	NavigationMenuValue
} from './root/context.svelte.js';

// Default export as namespace object
import * as NavigationMenuParts from './index.parts.js';
export default NavigationMenuParts;
