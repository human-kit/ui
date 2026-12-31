import { getContext, setContext } from 'svelte';
import type { MentionController } from '../core/controller.svelte.js';
import type { MentionRange } from '../core/markup.js';

/** The native field of a mention, for the parts that draw over it. */
export type MentionTextFieldState = {
	/** The plain text that the field shows. */
	readonly text: string;
	/** Where the tokens are in that text. */
	readonly ranges: readonly MentionRange[];
	/** The `<input>` or `<textarea>` element. */
	readonly element: HTMLInputElement | HTMLTextAreaElement | null;
	/** Whether the field is a textarea. A server has no element to ask. */
	readonly multiline?: boolean;
};

/** What `Mention.Root` gives its parts. */
export type MentionContext = {
	/** The stable id of the instance. */
	readonly instanceId: string;
	/** The state and the keyboard of the suggestions. A custom host uses it directly. */
	// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each trigger has its own item type
	readonly controller: MentionController<any>;
	/** The trigger strings, for the default markup. */
	readonly triggerChars: readonly string[];
	/** The native field, when `Mention.Input` or `Mention.Textarea` is in the root. */
	readonly textField: MentionTextFieldState | null;
	setTextField(field: MentionTextFieldState | null): void;
	/**
	 * Says, during a server render, that a part that shows the text of the field came before the
	 * field. The root then renders its parts a second time.
	 */
	awaitTextField?(): void;
};

const MENTION_KEY = Symbol('mention');

export function setMentionContext(ctx: MentionContext) {
	setContext(MENTION_KEY, ctx);
}

export function getMentionContext(): MentionContext | undefined {
	return getContext<MentionContext | undefined>(MENTION_KEY);
}

export function useMentionContext(part = 'Mention parts'): MentionContext {
	const ctx = getMentionContext();
	if (!ctx) throw new Error(`${part} must be used within a Mention.Root`);
	return ctx;
}
