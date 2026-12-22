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
