import type { ComponentProps } from 'svelte';
import type MentionRootComponent from './root/mention-root.svelte';
import type MentionInputComponent from './input/mention-input.svelte';
import type MentionTextareaComponent from './textarea/mention-textarea.svelte';
import type MentionHighlightComponent from './highlight/mention-highlight.svelte';
import type MentionPopupComponent from './popup/mention-popup.svelte';
import type MentionListComponent from './list/mention-list.svelte';
import type MentionItemComponent from './item/mention-item.svelte';
import type MentionEmptyComponent from './empty/mention-empty.svelte';
import type MentionLoadingComponent from './loading/mention-loading.svelte';

// Namespace export for composition: <Mention.Root>, <Mention.Textarea>, etc.
export * as Mention from './index.parts.js';

// Direct named exports for individual imports
export { default as MentionRoot } from './root/mention-root.svelte';
export { default as MentionInput } from './input/mention-input.svelte';
export { default as MentionTextarea } from './textarea/mention-textarea.svelte';
export { default as MentionHighlight } from './highlight/mention-highlight.svelte';
export { default as MentionPopup } from './popup/mention-popup.svelte';
export { default as MentionList } from './list/mention-list.svelte';
export { default as MentionItem } from './item/mention-item.svelte';
export { default as MentionEmpty } from './empty/mention-empty.svelte';
export { default as MentionLoading } from './loading/mention-loading.svelte';

export type MentionRootProps = ComponentProps<typeof MentionRootComponent>;
export type MentionInputProps = ComponentProps<typeof MentionInputComponent>;
export type MentionTextareaProps = ComponentProps<typeof MentionTextareaComponent>;
export type MentionHighlightProps = ComponentProps<typeof MentionHighlightComponent>;
export type MentionPopupProps = ComponentProps<typeof MentionPopupComponent>;
export type MentionListProps = ComponentProps<typeof MentionListComponent>;
export type MentionItemProps = ComponentProps<typeof MentionItemComponent>;
export type MentionEmptyProps = ComponentProps<typeof MentionEmptyComponent>;
export type MentionLoadingProps = ComponentProps<typeof MentionLoadingComponent>;

// Pure helpers: the markup, the trigger rules and the token ranges.
export {
	serializeMentions,
	serializeMentionToken,
	readMentionToken,
	parseMentions,
	defaultMentionTokenText,
	mentionSegmentsToText,
	mentionTextToSegments,
	type MentionToken,
	type MentionSegment,
	type MentionRange,
	type ParseMentionsOptions
} from './core/markup.js';
export {
	detectMentionTrigger,
	defaultMentionBoundary,
	DEFAULT_MENTION_MAX_LENGTH,
	type MentionMatch,
	type MentionTriggerRules
} from './core/trigger.js';
export { splitMentionText, type MentionTextPart } from './core/ranges.js';

// The controller and the adapter of a custom host.
export {
	MentionController,
	defaultMentionToken,
	type MentionHostAdapter,
	type MentionSource,
	type MentionTrigger,
	type MentionStatus,
	type MentionSelectDetails,
	type MentionControllerOptions
} from './core/controller.svelte.js';
export type { MentionValueDetails } from './core/text-field.svelte.js';

// Context
export {
	getMentionContext,
	setMentionContext,
	useMentionContext,
	type MentionContext,
	type MentionTextFieldState
} from './root/context.js';

// Default export as namespace object
import * as MentionParts from './index.parts.js';
export default MentionParts;
