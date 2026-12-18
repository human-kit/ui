// The composer has its own entry point, `@human-kit/ui/composer`, because it carries
// ProseMirror. The root entry of the library does not export it.
export * as Composer from './index.parts.js';

export type {
	ComposerAttachmentsProps,
	ComposerAttachmentsRenderProps,
	ComposerButtonProps,
	ComposerContentProps,
	ComposerMentionProps,
	ComposerRootProps,
	ComposerToggleProps,
	ComposerToolbarProps,
	ComposerUploadTriggerProps
} from './types.js';
export {
	ComposerContext,
	getComposerContext,
	type ComposerAttachment,
	type ComposerAttachmentMode,
	type ComposerAttachmentStatus,
	type ComposerFormatName,
	type ComposerSubmitDetail,
	type ComposerUpload,
	type ComposerUploadOptions,
	type ComposerValue
} from './root/context.svelte.js';
export {
	composerMarks,
	composerNodes,
	createComposerSchema,
	getDefaultComposerSchema,
	mentionNodeSpec,
	type ComposerMarkName,
	type ComposerNodeName,
	type ComposerSchemaOptions
} from './core/schema.js';
export {
	getLinkState,
	insertImage,
	isMarkActive,
	removeLink,
	setLink,
	type ComposerCommand,
	type ComposerCommandName,
	type ComposerLinkState,
	type ComposerMarkToggle,
	type ComposerNodeToggle,
	type InsertImageOptions,
	type SetLinkOptions
} from './core/commands.js';
export { countCharacters, isDocEmpty, type ComposerSubmitOn } from './core/plugins.js';
export { sanitizeImageUrl, sanitizeLinkUrl } from './core/url.js';
export {
	createMentionPlugin,
	mentionPluginKey,
	mentionTokenOf,
	type MentionPluginController,
	type MentionPluginOptions
} from './mention/plugin.js';
