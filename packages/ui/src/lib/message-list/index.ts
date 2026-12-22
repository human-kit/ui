export * as MessageList from './index.parts.js';

export { default as MessageListRoot } from './root/message-list-root.svelte';
export { default as MessageListViewport } from './viewport/message-list-viewport.svelte';
export { default as MessageListItem } from './item/message-list-item.svelte';
export { default as MessageListScrollToLatest } from './scroll-to-latest/message-list-scroll-to-latest.svelte';
export type {
	MessageAlign,
	MessageKey,
	MessageListContext,
	MessageListItemProps,
	MessageListRootProps,
	MessageListScrollToLatestProps,
	MessageListScrollToLatestState,
	MessageListViewportProps,
	ScrollToMessageOptions
} from './types.js';
export { getMessageListContext } from './root/context.js';

import * as MessageListParts from './index.parts.js';
export default MessageListParts;
