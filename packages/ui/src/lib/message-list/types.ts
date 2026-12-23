import type { Snippet } from 'svelte';
import type { HTMLAttributes, HTMLButtonAttributes } from 'svelte/elements';
import type { MessageListContext } from './root/context.js';

export type { MessageListContext } from './root/context.js';

export type MessageKey = string | number;

export type MessageAlign = 'start' | 'center' | 'end' | 'nearest';

export type ScrollToMessageOptions = {
	/**
	 * The place of the message in the viewport. `nearest` moves as little as possible.
	 * @default 'start'
	 */
	align?: MessageAlign;
	/** The default is `smooth` for a message up to three viewports away, and `instant` for a far one. */
	behavior?: 'smooth' | 'instant';
	/**
	 * Gives the focus to the message.
	 * @default false
	 */
	focus?: boolean;
};

type StyleProps = {
	/** The CSS class names of the element. */
	class?: string;
	/** The inline style of the element. */
	style?: string;
};

export type MessageListRootProps = Omit<
	HTMLAttributes<HTMLDivElement>,
	'children' | 'class' | 'style'
> &
	StyleProps & {
		/** The viewport, and the button that scrolls to the latest message. */
		children?: Snippet;
		/**
		 * The state and the actions of the list. Use `bind:context` to call `scrollToMessage` and
		 * `scrollToLatest`, and to read `atBottom`, `unread`, `firstUnreadKey` and `firstVisibleKey`.
		 */
		context?: MessageListContext;
		/** The element. Use `bind:element` to read it. */
		element?: HTMLDivElement | null;
	};

export type MessageListViewportProps<T> = Omit<
	HTMLAttributes<HTMLDivElement>,
	'children' | 'class' | 'style'
> &
	StyleProps & {
		/** The messages, from the oldest one to the latest one. */
		items: readonly T[];
		/** The content of a message. It gets the message and its index. */
		children: Snippet<[item: T, index: number]>;
		/**
		 * The key of a message. It must stay the same while the message changes. The default is the `id`
		 * of the message.
		 */
		getItemKey?: (item: T) => MessageKey;
		/**
		 * Tells which messages are the ones of the user. A new one always comes into view. It is not an
		 * unread message, and a screen reader does not read it again.
		 */
		isOwn?: (item: T) => boolean;
		/**
		 * Where a new message of the user goes. `end` puts it at the bottom, as in a chat between
		 * people. `start` puts it near the top, and the answer then grows below it.
		 * @default 'end'
		 */
		anchor?: 'end' | 'start';
		/**
		 * The last message still grows. A screen reader reads the message when this changes to `false`,
		 * and not each new word.
		 * @default false
		 */
		streaming?: boolean;
		/**
		 * The text that a screen reader reads for a new message. Return an empty text for no
		 * announcement. The default is the text of the message in the page.
		 */
		getAnnouncement?: (item: T) => string;
		/**
		 * Called when the user comes near the oldest message. Add the older messages at the start of
		 * `items`. When it returns a promise, the next call waits for it. Remove it when there are no
		 * more messages.
		 */
		onReachStart?: () => void | Promise<unknown>;
		/** Called when the list starts or stops to follow the latest message. */
		onAtBottomChange?: (atBottom: boolean) => void;
		/**
		 * The distance from the end, in pixels, in which the list follows the latest message.
		 * @default 24
		 */
		threshold?: number;
		/**
		 * The height of a message that the list did not measure yet, in pixels. The default is the
		 * average of the messages that it measured.
		 */
		estimatedHeight?: number;
		/**
		 * The distance around the viewport in which messages are in the page, in pixels.
		 * @default 600
		 */
		overscan?: number;
		/**
		 * Keeps only the messages near the viewport in the page. With `false`, all of them are in the
		 * page, and the find command of the browser finds each one.
		 * @default true
		 */
		virtualized?: boolean;
		/** Content before the oldest message, such as a status while older messages load. */
		header?: Snippet;
		/** The CSS class names of the element that holds the messages, for a width or a padding. */
		contentClass?: string;
		/** The element that scrolls. Use `bind:element` to read it. */
		element?: HTMLDivElement | null;
	};

export type MessageListItemProps = Omit<
	HTMLAttributes<HTMLElement>,
	'children' | 'class' | 'style'
> &
	StyleProps & {
		/** The content of the message. */
		children?: Snippet;
		/** The element. Use `bind:element` to read it. */
		element?: HTMLElement | null;
	};

export type MessageListScrollToLatestState = {
	/** The number of new messages that the user did not see. */
	unread: number;
};

export type MessageListScrollToLatestProps = Omit<
	HTMLButtonAttributes,
	'children' | 'class' | 'style' | 'type'
> &
	StyleProps & {
		/** The content of the button. It gets the number of unread messages. */
		children?: Snippet<[MessageListScrollToLatestState]>;
		/** The element. Use `bind:element` to read it. */
		element?: HTMLButtonElement | null;
	};
