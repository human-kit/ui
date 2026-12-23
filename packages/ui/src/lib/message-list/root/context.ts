import { getContext, setContext } from 'svelte';
import type { MessageKey, ScrollToMessageOptions } from '../types.js';
import type { MessageListState } from './state.svelte.js';

const KEY = Symbol('message-list');
const ROW_KEY = Symbol('message-list-row');

export type MessageListContext = {
	/** The list follows the latest message. */
	readonly atBottom: boolean;
	/** The number of new messages that the user did not see. */
	readonly unread: number;
	/**
	 * The first message that came while the list did not follow, for a "New messages" divider. It
	 * stays when the user reads the messages. It goes away when the user sends a message, or when
	 * another conversation comes. It moves when new messages come after the user read all of them.
	 */
	readonly firstUnreadKey: MessageKey | undefined;
	/** The message at the top edge of the viewport, for a date that stays in view. */
	readonly firstVisibleKey: MessageKey | undefined;
	/** Scrolls to a message. It returns `false` when no message has the key. */
	scrollToMessage: (key: MessageKey, options?: ScrollToMessageOptions) => boolean;
	/** Scrolls to the latest message, and follows it. */
	scrollToLatest: (options?: { behavior?: 'smooth' | 'instant' }) => void;
};

/** What the item knows about its message. */
export type MessageListRow = {
	readonly index: number;
	readonly count: number;
	readonly own: boolean;
	readonly streaming: boolean;
	/** The message came live, and the browser did not paint it yet. */
	readonly starting: boolean;
	/** The message came live, and its enter animation did not end. */
	readonly entering: boolean;
};

export function setMessageListContext(context: MessageListState) {
	setContext(KEY, context);
}

/** The state of the closest list. */
export function getMessageListContext(): MessageListContext | undefined {
	return getContext<MessageListContext | undefined>(KEY);
}

export function useMessageListContext(part: string): MessageListState {
	const context = getContext<MessageListState | undefined>(KEY);
	if (!context) throw new Error(`${part} must be used within MessageList.Root.`);
	return context;
}

export function setMessageListRow(row: MessageListRow) {
	setContext(ROW_KEY, row);
}

export function useMessageListRow(part: string): MessageListRow {
	const row = getContext<MessageListRow | undefined>(ROW_KEY);
	if (!row) throw new Error(`${part} must be used within MessageList.Viewport.`);
	return row;
}
