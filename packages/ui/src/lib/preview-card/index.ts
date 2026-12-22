import type { ComponentProps } from 'svelte';
import type PreviewCardRootComponent from './root/preview-card-root.svelte';
import type PreviewCardTriggerComponent from './trigger/preview-card-trigger.svelte';
import type PreviewCardContentComponent from './content/preview-card-content.svelte';
import type PreviewCardArrowComponent from './arrow/preview-card-arrow.svelte';

// Namespace export for component composition: <PreviewCard.Root>, <PreviewCard.Trigger>, etc.
export * as PreviewCard from './index.parts.js';

// Direct named exports for individual imports
export { default as PreviewCardRoot } from './root/preview-card-root.svelte';
export { default as PreviewCardTrigger } from './trigger/preview-card-trigger.svelte';
export { default as PreviewCardContent } from './content/preview-card-content.svelte';
export { default as PreviewCardArrow } from './arrow/preview-card-arrow.svelte';
export type PreviewCardRootProps = ComponentProps<typeof PreviewCardRootComponent>;
export type PreviewCardTriggerProps = ComponentProps<typeof PreviewCardTriggerComponent>;
export type PreviewCardContentProps<Payload = unknown> = ComponentProps<
	typeof PreviewCardContentComponent<Payload>
>;
export type PreviewCardArrowProps = ComponentProps<typeof PreviewCardArrowComponent>;

export type {
	PreviewCardCloseReason,
	PreviewCardOpenChangeDetails,
	PreviewCardOpenReason
} from './root/context.svelte.js';

// Default export as namespace object
import * as PreviewCardParts from './index.parts.js';
export default PreviewCardParts;
