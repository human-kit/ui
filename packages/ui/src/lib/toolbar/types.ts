import type { ComponentProps, Snippet } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';
import type SeparatorComponent from '../separator/separator.svelte';

export type ToolbarOrientation = 'horizontal' | 'vertical';

export type ToolbarRootProps = Omit<
	HTMLAttributes<HTMLDivElement>,
	'children' | 'class' | 'role' | 'aria-orientation' | 'aria-disabled'
> & {
	/**
	 * The direction of the toolbar. It sets the arrow keys that move the focus: the left and right
	 * keys, or the up and down keys.
	 * @default 'horizontal'
	 */
	orientation?: ToolbarOrientation;
	/**
	 * Moves the focus from the last item to the first item, and from the first item to the last
	 * item.
	 * @default true
	 */
	loop?: boolean;
	/**
	 * Stops the interaction with each item of the toolbar. The items stay focusable, thus a
	 * keyboard user finds them.
	 * @default false
	 */
	disabled?: boolean;
	/** The controls of the toolbar, as they are. */
	children?: Snippet;
	/** The CSS class names of the element. */
	class?: string;
	/** A bindable reference to the toolbar element. */
	element?: HTMLDivElement | null;
};

export type ToolbarGroupProps = Omit<
	HTMLAttributes<HTMLDivElement>,
	'children' | 'class' | 'role' | 'aria-disabled'
> & {
	/**
	 * Stops the interaction with each item of the group. The items stay focusable, thus a keyboard
	 * user finds them.
	 * @default false
	 */
	disabled?: boolean;
	/** The controls of the group. */
	children?: Snippet;
	/** The CSS class names of the element. */
	class?: string;
	/** A bindable reference to the group element. */
	element?: HTMLDivElement | null;
};

export type ToolbarSeparatorProps = Omit<
	ComponentProps<typeof SeparatorComponent>,
	'orientation' | 'value' | 'min' | 'max' | 'step' | 'largeStep' | 'onValueChange' | 'disabled'
>;
