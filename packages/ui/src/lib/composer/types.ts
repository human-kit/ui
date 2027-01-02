import type { Schema } from '../internal/editor/model/index.js';
import type { Snippet } from 'svelte';
import type { HTMLAttributes, HTMLButtonAttributes } from 'svelte/elements';
import type {
	ComposerCommandName,
	ComposerMarkToggle,
	ComposerNodeToggle
} from './core/commands.js';
import type { ComposerSubmitOn } from './core/plugins.js';
import type { MentionToken } from '../mention/core/markup.js';
import type {
	ComposerAttachment,
	ComposerAttachmentMode,
	ComposerContext,
	ComposerFileRejection,
	ComposerFormatName,
	ComposerPlugin,
	ComposerSubmitDetail,
	ComposerUpload,
	ComposerValue
} from './root/context.svelte.js';

export type ComposerRootProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class'> & {
	/**
	 * The document as JSON, in the format of ProseMirror. When you give this prop, it is the source of truth, with
	 * `bind:value` or without it. The composer writes each change here and reports it through
	 * `onValueChange`.
	 */
	value?: ComposerValue;
	/** The document at the start, for when you give no `value`. */
	defaultValue?: ComposerValue;
	/** The composer calls it with the new document after each change by the user. */
	onValueChange?: (value: ComposerValue) => void;
	/**
	 * The schema of the document. Make one with `createComposerSchema` to remove nodes and marks, or
	 * to add them (a mention node, say). Read once, at the start.
	 */
	schema?: Schema;
	/** The hint that the empty editor shows. It goes to `aria-placeholder` and `data-placeholder`. */
	placeholder?: string;
	/** Stops all edits and commands. The content and the toolbar get `data-disabled`. */
	disabled?: boolean;
	/** Stops the edits, but the user can still select and copy the text. */
	readonly?: boolean;
	/**
	 * The maximum number of characters. Each break between blocks counts as one character, as in a
	 * plain-text field. A change past the limit is refused, and a paste is cut to fit.
	 */
	maxLength?: number;
	/**
	 * The key that sends the message. With `'enter'`, Enter sends and Shift+Enter starts a new
	 * line. With `'mod+enter'`, Ctrl+Enter (Cmd+Enter on a Mac) sends. The Enter that ends an
	 * input method composition never sends. The Enter key of an on-screen keyboard starts a new
	 * line, see `hasSendButton`.
	 * @default 'none'
	 */
	submitOn?: ComposerSubmitOn;
	/**
	 * Whether your application has a send button. With `submitOn="enter"`, the Enter key of an
	 * on-screen keyboard then starts a new line, because it has no Shift+Enter, and the button
	 * sends. Set it to `false` when there is no button: that key then sends too. Enter on a real
	 * keyboard always sends, also on a phone or a tablet.
	 * @default true
	 */
	hasSendButton?: boolean;
	/**
	 * The composer calls it when the user sends the message. It does not clear the editor. An empty
	 * message is not sent.
	 */
	onSubmit?: (detail: ComposerSubmitDetail) => void;
	/**
	 * Uploads a pasted, dropped or picked file and returns its URL. Without it, the composer
	 * accepts no files.
	 */
	upload?: ComposerUpload;
	/**
	 * Where an uploaded image goes: `'inline'` puts it into the text where the user pasted or
	 * dropped it; `'attachments'` keeps it in the list of attachments.
	 * @default 'attachments'
	 */
	attachmentMode?: ComposerAttachmentMode;
	/**
	 * The files that the composer accepts, in the syntax of the `accept` attribute.
	 * @default 'image/*'
	 */
	accept?: string;
	/**
	 * The composer calls it with the files that it did not take, one time for each paste, drop or
	 * pick. It also announces them to screen readers.
	 */
	onReject?: (rejections: ComposerFileRejection[]) => void;
	/** The composer calls it when an attachment is added, changes or is removed. */
	onAttachmentsChange?: (attachments: ComposerAttachment[]) => void;
	/**
	 * More editor plugins, made with `Plugin`. They go before the plugins of the composer, thus
	 * their keys win (a mention list can take Enter before submit does). A plugin from
	 * `prosemirror-state` also works. Read once, at the start.
	 */
	plugins?: readonly ComposerPlugin[];
	/**
	 * The text that the composer announces when a format changes. Return `null` to say nothing.
	 * The default is "Bold on", "Bold off", and the like.
	 */
	formatAnnouncement?: (name: ComposerFormatName, active: boolean) => string | null;
	/** The state of the composer, for a custom control outside the root. */
	context?: ComposerContext;
	element?: HTMLDivElement | null;
	class?: string;
	children?: Snippet<[ComposerContext]>;
};

export type ComposerContentProps = Omit<
	HTMLAttributes<HTMLDivElement>,
	'children' | 'class' | 'role' | 'contenteditable'
> & {
	class?: string;
	element?: HTMLDivElement | null;
};

export type ComposerToolbarProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class'> & {
	/**
	 * The direction of the arrow keys.
	 * @default 'horizontal'
	 */
	orientation?: 'horizontal' | 'vertical';
	/**
	 * Whether the focus goes from the last control to the first and back.
	 * @default true
	 */
	loop?: boolean;
	class?: string;
	element?: HTMLDivElement | null;
	children?: Snippet;
};

type ControlProps = Omit<HTMLButtonAttributes, 'type' | 'class' | 'children'> & {
	class?: string;
	element?: HTMLButtonElement | null;
	children?: Snippet;
};

export type ComposerToggleProps = ControlProps & {
	/** The mark that the toggle turns on and off. Give `mark` or `node`. */
	mark?: ComposerMarkToggle;
	/** The block type that the toggle turns on and off. Give `mark` or `node`. */
	node?: ComposerNodeToggle;
};

export type ComposerButtonProps = Omit<ControlProps, 'onclick'> & {
	/** The built-in command that the button runs. */
	command?: ComposerCommandName;
	/** Runs on a press, after the command (when there is one). Use it for a custom control. */
	onPress?: (composer: ComposerContext) => void;
	/** Disables the button. Without `command`, the button is on while the editor is editable. */
	disabled?: boolean;
	onclick?: HTMLButtonAttributes['onclick'];
};

export type ComposerUploadTriggerProps = ControlProps;

export type ComposerAttachmentsRenderProps = {
	attachments: ComposerAttachment[];
	/** Removes the attachment: it stops its upload and revokes its preview URL. */
	remove: (id: string) => void;
	/** Uploads the attachment again after an error. */
	retry: (id: string) => void;
};

export type ComposerAttachmentsProps = Omit<
	HTMLAttributes<HTMLDivElement>,
	'children' | 'class'
> & {
	class?: string;
	element?: HTMLDivElement | null;
	children?: Snippet<[ComposerAttachmentsRenderProps]>;
};

export type ComposerMentionProps = {
	/**
	 * The name of the chip node in the schema. Add the node with
	 * `createComposerSchema({ nodes: { mention: mentionNodeSpec } })`. Read once, at the start.
	 * @default 'mention'
	 */
	node?: string;
	/**
	 * The content of each chip, on the client. It gets the token: `trigger`, `id`, `label` and
	 * `data`. Without it, a chip holds its trigger and its label as text. The server always writes
	 * that text. Read once, at the start.
	 */
	chip?: Snippet<[MentionToken]>;
	/**
	 * Turns pasted plain text with the mention markup, such as `@[Ana](user:42)`, into chips. Only
	 * the triggers of `Mention.Root` count.
	 * @default true
	 */
	pasteMarkup?: boolean;
};
