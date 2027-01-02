import type { Snippet } from 'svelte';
import type { HTMLAttributes, HTMLInputAttributes } from 'svelte/elements';

/** One thing that the menu can do or open. Add your own fields: the row receives them. */
export type CommandItem = {
	/** A key that no other item of the menu has. */
	id: string | number;
	label: string;
	/** A second line. The search reads it too. */
	description?: string;
	/** More words that find it: "appointment" for "New visit". */
	keywords?: string[];
	/** The name of the group, which is also its heading. */
	group?: string;
	/** Its own shortcut, for example `Mod+Shift+P`. `Mod` is Command or Control. */
	shortcut?: string;
	/** An address: the row is then a link. */
	href?: string;
	disabled?: boolean;
	/** Keeps the menu open after the action. */
	keepOpen?: boolean;
	onAction?: () => void;
	/** The commands of a page of its own. The item opens the page and does not close the menu. */
	items?: CommandItem[];
	/** The results of a page of its own, from a server. */
	load?: CommandLoad;
};

/**
 * Gets the results for a query. `signal` stops the request when the user types more: give it to
 * `fetch`. An answer that comes too late is dropped in all cases.
 */
export type CommandLoad<T extends CommandItem = CommandItem> = (
	query: string,
	options: { signal: AbortSignal }
) => Promise<T[]>;

/** Returns 0 or `false` to hide an item. A greater number puts it higher. */
export type CommandFilter<T extends CommandItem = CommandItem> = (
	item: T,
	query: string
) => number | boolean;

/** The state that the snippet of `Command.Root` and `getCommandContext` give. */
export type CommandContext<T extends CommandItem = CommandItem> = {
	readonly query: string;
	/** The item whose page the menu shows. `undefined` for the first page. */
	readonly page: T | undefined;
	/** The number of rows after the filter. */
	readonly count: number;
	readonly isLoading: boolean;
	/** What `load` threw. */
	readonly error: unknown;
	readonly isOpen: boolean;
	setQuery: (query: string) => void;
	open: () => void;
	close: () => void;
	/** Goes to the page before this one. */
	back: () => void;
	/** Calls `load` again after an error. */
	retry: () => void;
};

export type CommandRootProps<T extends CommandItem = CommandItem> = {
	items?: T[];
	/** Results from a server. They come after the items that agree with the query. */
	load?: CommandLoad<T>;
	/** The milliseconds with no key press before `load` runs again. */
	loadDelay?: number;
	/**
	 * Shows the loading state, for data that you get outside `load`. No row is active while it is
	 * `true`. Set it in the same event as the query, before a pause of your own.
	 */
	loading?: boolean;
	query?: string;
	/** The filter and the order of `items`. `null` shows them as they are. */
	filter?: CommandFilter<T> | null;
	/** The open state of `Command.Dialog`. */
	open?: boolean;
	/** The shortcut that opens and closes the menu from all of the page, for example `Mod+K`. */
	hotkey?: string;
	/** Makes the shortcuts of the items operate while the menu is closed. */
	registerShortcuts?: boolean;
	/**
	 * What Escape does. `close` closes the menu with one press. `clear` first clears the query, then
	 * goes back a page, and then closes.
	 */
	escape?: 'close' | 'clear';
	/** At the last row, the arrow key goes to the first one, and at the first row, to the last one. */
	loop?: boolean;
	onQueryChange?: (query: string) => void;
	onOpenChange?: (open: boolean) => void;
	/** Called for each item, after its own `onAction`. */
	onAction?: (item: T) => void;
	children?: Snippet<[CommandContext<T>]>;
};

type Part<E extends HTMLElement, C = Snippet> = Omit<HTMLAttributes<E>, 'class' | 'children'> & {
	class?: string;
	children?: C;
	element?: E | null;
};

export type CommandInputProps = Omit<HTMLInputAttributes, 'class' | 'value' | 'type'> & {
	class?: string;
	element?: HTMLInputElement | null;
};

export type CommandListProps<T extends CommandItem = CommandItem> = Omit<
	Part<HTMLDivElement>,
	'children'
> & {
	/** Draws one row. Put a `Command.Item` in it. */
	children: Snippet<[T]>;
	/** Draws the heading of a group. The default is its name. */
	heading?: Snippet<[string]>;
	/** The CSS class names of the box of a group. */
	groupClass?: string;
	/** The CSS class names of a heading. */
	headingClass?: string;
	/**
	 * Draws only the rows near the viewport. The rows can have different heights. The default is
	 * `true` for more than 100 rows. The list must be the element that scrolls.
	 */
	virtualized?: boolean;
};

export type CommandItemProps = Omit<HTMLAttributes<HTMLElement>, 'class' | 'children' | 'id'> & {
	item: CommandItem;
	class?: string;
	/** The content of the row. The default is the label. */
	children?: Snippet;
	element?: HTMLElement | null;
};

export type CommandShortcutProps = Part<HTMLSpanElement, Snippet<[string[]]>> & {
	/** The shortcut, for example `Mod+K`. */
	keys: string;
	/** The CSS class names of each key. */
	keyClass?: string;
};

export type CommandBackProps = Part<HTMLButtonElement, Snippet<[CommandItem]>>;
export type CommandEmptyProps = Part<HTMLDivElement, Snippet<[string]>>;
export type CommandLoadingProps = Part<HTMLDivElement>;
export type CommandErrorProps = Part<
	HTMLDivElement,
	Snippet<[{ error: unknown; retry: () => void }]>
>;
