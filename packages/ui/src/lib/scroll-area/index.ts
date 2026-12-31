import type { ComponentProps } from 'svelte';
import type ScrollAreaCornerComponent from './corner/scroll-area-corner.svelte';
import type ScrollAreaRootComponent from './root/scroll-area-root.svelte';
import type ScrollAreaScrollbarComponent from './scrollbar/scroll-area-scrollbar.svelte';
import type ScrollAreaThumbComponent from './thumb/scroll-area-thumb.svelte';
import type ScrollAreaViewportComponent from './viewport/scroll-area-viewport.svelte';

export * as ScrollArea from './index.parts.js';

export { default as ScrollAreaRoot } from './root/scroll-area-root.svelte';
export { default as ScrollAreaViewport } from './viewport/scroll-area-viewport.svelte';
export { default as ScrollAreaScrollbar } from './scrollbar/scroll-area-scrollbar.svelte';
export { default as ScrollAreaThumb } from './thumb/scroll-area-thumb.svelte';
export { default as ScrollAreaCorner } from './corner/scroll-area-corner.svelte';
export type ScrollAreaRootProps = ComponentProps<typeof ScrollAreaRootComponent>;
export type ScrollAreaViewportProps = ComponentProps<typeof ScrollAreaViewportComponent>;
export type ScrollAreaScrollbarProps = ComponentProps<typeof ScrollAreaScrollbarComponent>;
export type ScrollAreaThumbProps = ComponentProps<typeof ScrollAreaThumbComponent>;
export type ScrollAreaCornerProps = ComponentProps<typeof ScrollAreaCornerComponent>;
export { getScrollAreaContext } from './root/context.js';
export type { ScrollAreaContext, ScrollAreaOrientation, ScrollAreaVisibility } from './types.js';

import * as ScrollAreaParts from './index.parts.js';
export default ScrollAreaParts;
