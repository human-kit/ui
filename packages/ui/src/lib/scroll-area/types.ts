import type { Snippet } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';

/** The directions in which the content scrolls. */
export type ScrollAreaOrientation = 'vertical' | 'horizontal' | 'both';

/** When the scrollbars show. */
export type ScrollAreaVisibility = 'hover' | 'scroll' | 'auto' | 'always';

type DivProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class' | 'style'> & {
	/** The CSS class names of the element. */
	class?: string;
	/** The inline style of the element. It comes after the style that the component sets. */
	style?: string;
	/** The element. Use `bind:element` to read it. */
	element?: HTMLDivElement | null;
};

/** The state of the area, from `bind:context` or `getScrollAreaContext`. */
export type ScrollAreaContext = {
	/** The content is wider than the viewport. */
	readonly hasOverflowX: boolean;
	/** The content is higher than the viewport. */
	readonly hasOverflowY: boolean;
	/** There is hidden content before the start edge, in the horizontal direction. */
	readonly overflowXStart: boolean;
	/** There is hidden content after the end edge, in the horizontal direction. */
	readonly overflowXEnd: boolean;
	/** There is hidden content before the top edge. */
	readonly overflowYStart: boolean;
	/** There is hidden content after the bottom edge. */
	readonly overflowYEnd: boolean;
	/** The content scrolls now. */
	readonly scrolling: boolean;
};

export type ScrollAreaRootProps = DivProps & {
	/**
	 * The directions in which the content scrolls. The content does not scroll in the other
	 * direction.
	 * @default 'vertical'
	 */
	orientation?: ScrollAreaOrientation;
	/**
	 * When the scrollbars show. `hover` shows them while the pointer is over the area, or while the
	 * content scrolls. `scroll` shows them only while the content scrolls. `auto` shows them while
	 * the content is longer than the area. `always` shows them at all times.
	 * @default 'hover'
	 */
	visibility?: ScrollAreaVisibility;
	/**
	 * The time that a scrollbar stays after the last scroll, or after the pointer leaves, in
	 * milliseconds. It applies to `hover` and to `scroll`.
	 * @default 600
	 */
	hideDelay?: number;
	/**
	 * The element that scrolls, in place of `ScrollArea.Viewport`. Give the element of a component
	 * that scrolls its own content, such as a virtualized `ListBox.Root`. The element gets a tab
	 * stop only when it has no role, no `tabindex` and no control in it.
	 */
	viewport?: HTMLElement | null;
	/**
	 * The state of the area. Use `bind:context` to read which edges have hidden content, such as
	 * `overflowYEnd`.
	 */
	context?: ScrollAreaContext;
	/** The viewport, the scrollbars and the corner. */
	children?: Snippet;
};

export type ScrollAreaViewportProps = DivProps & {
	/** The content that scrolls. */
	children?: Snippet;
	/** The CSS class names of the element that holds the content, for a layout or a padding. */
	contentClass?: string;
};

export type ScrollAreaScrollbarProps = DivProps & {
	/**
	 * The direction of the scrollbar. The default is the `orientation` of the root, or `vertical`
	 * when the root scrolls in the two directions.
	 */
	orientation?: 'vertical' | 'horizontal';
	/**
	 * The shortest length of the thumb, in pixels. A long content then keeps a thumb that the user
	 * can press.
	 * @default 24
	 */
	minThumbSize?: number;
	/** The thumb. */
	children?: Snippet;
};

export type ScrollAreaThumbProps = DivProps & {
	/** Content inside the thumb. */
	children?: Snippet;
};

export type ScrollAreaCornerProps = DivProps & {
	/** Content inside the corner. */
	children?: Snippet;
};
