import type { HTMLAttributes, HTMLButtonAttributes } from 'svelte/elements';
import type { Snippet } from 'svelte';
import type { TransitionConfig } from 'svelte/transition';
import type {
	TreeActionHandler,
	TreeContext,
	TreeDisabledBehavior,
	TreeNodeId,
	TreeSelectionBehavior,
	TreeSelectionMode
} from './root/context.svelte.js';

export type TreeSelectionPropagation = 'none' | 'descendants';

/**
 * A Svelte transition applied to each tree item row as it enters/leaves the visible set (i.e. when a
 * branch is expanded or collapsed). The library does not animate by default — pass one of these to
 * `Tree.Root`'s `itemTransition` to opt in. Compatible with `svelte/transition` functions (e.g.
 * `slide`, `fade`) and the bundled `collapseMotion` helper.
 */
export type TreeItemTransition = (
	node: Element,
	params: undefined,
	options: { direction: 'in' | 'out' | 'both' }
) => TransitionConfig;

export type TreeEmptyStateRenderProps = {
	empty: boolean;
};

export type TreeRootProps<T extends object = object> = Omit<
	HTMLAttributes<HTMLDivElement>,
	'children'
> & {
	/**
	 * The keys of the expanded nodes. By default it goes in the two directions: use
	 * `bind:expandedKeys`.
	 */
	expandedKeys?: Iterable<TreeNodeId>;
	/** The expanded keys at the start, for when you give no `expandedKeys`. */
	defaultExpandedKeys?: Iterable<TreeNodeId>;
	/**
	 * Give your own code full control of the expansion. The component stops to write back to
	 * `expandedKeys`, and it reports only through `onExpandedKeysChange`. Thus the parent can refuse
	 * a change: the parent does not send the new keys down. The default is off, because
	 * `bind:expandedKeys` is the usual case and it needs the write-back.
	 */
	controlledExpandedKeys?: boolean;
	/**
	 * The keys of the selected nodes. By default it goes in the two directions: use
	 * `bind:selectedKeys`.
	 */
	selectedKeys?: Iterable<TreeNodeId>;
	/** The selected keys at the start, for when you give no `selectedKeys`. */
	defaultSelectedKeys?: Iterable<TreeNodeId>;
	/** Give your own code full control of the selection. Read `controlledExpandedKeys`. */
	controlledSelectedKeys?: boolean;
	disabledKeys?: Iterable<TreeNodeId>;
	selectionMode?: TreeSelectionMode;
	selectionBehavior?: TreeSelectionBehavior;
	disabledBehavior?: TreeDisabledBehavior;
	selectionPropagation?: TreeSelectionPropagation;
	/**
	 * With `selectionPropagation="descendants"`, the keys of the closed branches that start
	 * partly selected, for a selection that holds nodes deep inside them. The children of a
	 * closed branch register after the first paint. Without this hint, such a branch is
	 * unchecked on the server, and it becomes mixed when its subtree registers. A hint stops
	 * counting when the branch's subtree is registered, or when every selected key is.
	 */
	partiallySelectedKeys?: Iterable<TreeNodeId>;
	disallowEmptySelection?: boolean;
	items?: Iterable<T>;
	children?: Snippet | Snippet<[T]>;
	renderEmptyState?: Snippet<[TreeEmptyStateRenderProps]>;
	onExpandedKeysChange?: (keys: Set<TreeNodeId>) => void;
	onSelectionChange?: (keys: Set<TreeNodeId>) => void;
	onAction?: TreeActionHandler;
	/**
	 * The enter transition and the exit transition of each item row, when a node expands or closes.
	 * The default is none. When the tree itself is removed, its rows do not play the exit.
	 * A node that changes again in the middle of the transition goes back from where it is.
	 */
	itemTransition?: TreeItemTransition;
	/**
	 * Render only the rows near the viewport. Every row must be `rowHeight` pixels tall, and the
	 * root must be the scroller: give it a height and `overflow: auto`. Sections are not rendered
	 * in this mode, and `itemTransition` is ignored, since rows mount as they scroll in.
	 */
	virtualizer?: { rowHeight: number; overscan?: number };
	class?: string;
	context?: TreeContext;
	element?: HTMLElement;
};

export type TreeItemProps<T = unknown> = Omit<
	HTMLAttributes<HTMLDivElement>,
	'children' | 'id' | 'role' | 'tabindex'
> & {
	id?: TreeNodeId;
	value?: T;
	title?: string;
	textValue?: string;
	disabled?: boolean;
	children?: Snippet;
	class?: string;
};

export type TreeChildrenProps = Omit<
	HTMLAttributes<HTMLDivElement>,
	'children' | 'class' | 'id' | 'role' | 'hidden' | 'aria-hidden'
> & {
	children?: Snippet;
	class?: string;
};

/** Markup of the visible row that is not a Tree part: icons, badges, counts. */
export type TreeItemContentProps = {
	children?: Snippet;
};

export type TreeLabelProps = Omit<HTMLAttributes<HTMLSpanElement>, 'children'> & {
	children?: Snippet;
	class?: string;
};

export type TreeTriggerProps = Omit<
	HTMLButtonAttributes,
	'type' | 'children' | 'class' | 'aria-expanded' | 'aria-controls' | 'disabled' | 'tabindex'
> & {
	children?: Snippet;
	class?: string;
};

export type TreeCheckboxProps = Omit<
	HTMLAttributes<HTMLSpanElement>,
	| 'children'
	| 'class'
	| 'id'
	| 'role'
	| 'tabindex'
	| 'aria-checked'
	| 'aria-disabled'
	| 'onclick'
	| 'onkeydown'
> & {
	id?: string;
	title?: string;
	children?: Snippet;
	class?: string;
	'aria-label'?: string;
	'aria-labelledby'?: string;
};

export type TreeCheckboxIndicatorProps = Omit<
	HTMLAttributes<HTMLSpanElement>,
	'children' | 'class'
> & {
	forceMount?: boolean;
	children?: Snippet;
	class?: string;
};

export type TreeSectionProps<T extends object = object> = Omit<
	HTMLAttributes<HTMLDivElement>,
	'children' | 'id'
> & {
	id?: TreeNodeId;
	value?: T;
	items?: Iterable<T>;
	children?: Snippet | Snippet<[T]>;
	class?: string;
};

export type TreeHeaderProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
	children?: Snippet;
	class?: string;
};
