import type { Snippet } from 'svelte';
import type { HTMLAnchorAttributes } from 'svelte/elements';

export type LinkRenderState = {
	/** The pointer is on the link. */
	readonly hovered: boolean;
	/** The user presses the link, with the pointer or with `Enter`. */
	readonly pressed: boolean;
	/** The link has the focus. */
	readonly focused: boolean;
	/** The link has the focus, and the user moves with the keyboard. */
	readonly focusVisible: boolean;
	/** The link goes to the page or the place where the user is. */
	readonly current: boolean;
	readonly disabled: boolean;
	readonly external: boolean;
};

export type LinkCurrent = boolean | 'page' | 'step' | 'location' | 'date' | 'time';

export type LinkRootProps = Omit<
	HTMLAnchorAttributes,
	'children' | 'class' | 'href' | 'aria-current' | 'aria-disabled'
> & {
	/**
	 * The address. Without it, the element is still a link for the keyboard and for a screen reader,
	 * and `onclick` tells what it does.
	 */
	href?: string | null;
	/**
	 * Takes the address away. The link stays in the page as a link that is not available. It has no
	 * tab stop, and it does not call `onclick`.
	 * @default false
	 */
	disabled?: boolean;
	/**
	 * Opens the address in a new tab, and marks it as another site. A `target` or a `rel` of yours
	 * replaces the one that the component sets.
	 * @default false
	 */
	external?: boolean;
	/**
	 * Marks the link as the place where the user is, with `aria-current`. `true` is the page.
	 * @default false
	 */
	current?: LinkCurrent;
	/**
	 * The content. As a snippet with one argument, it gets the live state: hovered, pressed, focused,
	 * focusVisible, current, disabled and external.
	 */
	children?: Snippet<[LinkRenderState]> | Snippet;
	/** The CSS class names of the element. */
	class?: string;
	/** The element. Use `bind:element` to read it. */
	element?: HTMLAnchorElement | null;
};
