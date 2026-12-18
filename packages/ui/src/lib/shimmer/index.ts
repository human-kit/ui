import type { ComponentProps } from 'svelte';
import type ShimmerElapsedComponent from './elapsed/shimmer-elapsed.svelte';
import type ShimmerRootComponent from './root/shimmer-root.svelte';
import type ShimmerStatusComponent from './status/shimmer-status.svelte';
import type ShimmerTextComponent from './text/shimmer-text.svelte';

export * as Shimmer from './index.parts.js';

export { default as ShimmerRoot } from './root/shimmer-root.svelte';
export { default as ShimmerText } from './text/shimmer-text.svelte';
export { default as ShimmerStatus } from './status/shimmer-status.svelte';
export { default as ShimmerElapsed } from './elapsed/shimmer-elapsed.svelte';
export type ShimmerRootProps = ComponentProps<typeof ShimmerRootComponent>;
export type ShimmerTextProps = ComponentProps<typeof ShimmerTextComponent>;
export type ShimmerStatusProps = ComponentProps<typeof ShimmerStatusComponent>;
export type ShimmerElapsedProps = ComponentProps<typeof ShimmerElapsedComponent>;
export type { ShimmerElapsedState, ShimmerStatusState } from './types.js';
export { formatElapsed } from './elapsed/format.js';
export {
	getShimmerContext,
	setShimmerContext,
	useShimmerContext,
	type ShimmerContext
} from './root/context.js';

import * as ShimmerParts from './index.parts.js';
export default ShimmerParts;
