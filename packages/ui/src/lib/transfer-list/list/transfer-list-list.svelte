<script lang="ts" generics="T extends object = object">
	import type { Snippet } from 'svelte';
	import { tick, untrack } from 'svelte';
	import { isApplePlatform } from '../../internal/environment.js';
	import { ListBoxRoot as ListBox, type ListBoxContext } from '../../listbox/index.js';
	import { setTransferListSide, useTransferListContext } from '../root/context.js';
	import { oppositeSide, type TransferListMoved, type TransferListSide } from '../root/types.js';

	/**
	 * The list behind TransferList.Source and TransferList.Target.
	 *
	 * Both sides behave identically — the only difference is which slice of the Root's
	 * state they read — so the behaviour lives here once and the two public parts are
	 * thin wrappers over it.
	 */
	type TransferListListProps = {
		/** Which side this list shows. Set by Source and Target, never by a consumer. */
		side: TransferListSide;
		/**
		 * The accessible name of the list. The move buttons and the live region also use it. This is why
		 * it is a string, and not only an `aria-label` value: "Move selected to Selected" is clearer
		 * than "move right", and it stays correct in a right-to-left layout.
		 */
		label: string;
		/** The id of a heading that the user sees, for when the list already has one. */
		'aria-labelledby'?: string;
		/**
		 * Shows only the items for which this function returns `true`. The input that controls it is
		 * yours, and this prop decides only which items the list shows.
		 *
		 * With a filter, "move all" means the rows that the user sees, and not all of the items at that
		 * side. This is what the button appears to promise while a filter is on.
		 */
		filter?: (item: T, index: number) => boolean;
		/** The content for each item at this side. */
		children?: Snippet<[T]>;
		/** The content while the side has no items. If you give none, the component makes nothing. */
		emptyPlaceholder?: string | Snippet;
		/** Makes only the rows near the viewport. Read the `virtualizer` prop of `ListBox`. */
		virtualizer?: { rowHeight?: number; overscan?: number };
		/** The CSS class names of the list element. */
		class?: string;
	};

	let {
		side,
		label,
		'aria-labelledby': ariaLabelledBy,
		filter,
		children,
		emptyPlaceholder,
		virtualizer,
		class: className = ''
	}: TransferListListProps = $props();

	const ctx = useTransferListContext<T>('TransferList.Source / TransferList.Target');

	// A list is one side for its whole life — `Source` and `Target` each hard-code it — so
	// the initial value is the only one there will ever be.
	setTransferListSide(untrack(() => side));

	let listContext = $state<ListBoxContext | undefined>();
	let listElement = $state<HTMLElement | undefined>();

	const allItems = $derived(ctx.getItems(side));
	const items = $derived(filter ? allItems.filter(filter) : allItems);
	const selection = $derived(ctx.getSelection(side));

	// Reported so "move all" and the shortcut act on the rows the user can see. Registered at
	// init too, because effects do not run on the server and the buttons would otherwise
	// render disabled in the markup.
	untrack(() => ctx.setVisibleKeys(side, items.map(ctx.getKey)));

	$effect(() => {
		ctx.setVisibleKeys(
			side,
			items.map((item) => ctx.getKey(item))
		);
		return () => ctx.setVisibleKeys(side, null);
	});

	// Both keys work everywhere — only the name changes, so an Apple user is not told to press
	// a modifier their keyboard uses for something else.
	const shortcutName = isApplePlatform ? 'Meta+Enter' : 'Control+Enter';

	/**
	 * Sends this list's selection to the other one.
	 *
	 * Captured on the list rather than handed to `ListBox` as an `onkeydown`: the listbox
	 * treats Enter as "toggle this option" in its own bubble-phase handler, so the shortcut
	 * has to claim the event before it gets there.
	 */
	function handleShortcut(event: KeyboardEvent) {
		if (!ctx.moveShortcut) return;
		if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return;

		const keys = ctx.getMovableSelection(side);
		if (keys.length === 0) return;

		event.preventDefault();
		event.stopPropagation();

		const destination = oppositeSide(side);
		const index = items.findIndex((item) => ctx.getKey(item) === keys[0]);

		ctx.move(keys, destination);

		// Same rule as a double click: the rows the user was on are gone, so focus goes to
		// whatever took their place, or follows them when this side empties.
		void tick().then(() => {
			if (!ctx.focusItemAt(side, index)) ctx.focusList(destination);
		});
	}

	$effect(() => {
		const element = listElement;
		if (!element) return;
		element.addEventListener('keydown', handleShortcut, true);
		return () => element.removeEventListener('keydown', handleShortcut, true);
	});

	/** The move whose first row this list already brought into view. */
	let revealed: TransferListMoved | null = null;

	$effect(() => {
		const moved = ctx.moved;
		if (moved?.to !== side || moved === revealed) return;
		// The parent can accept the move later: until then the row is not in `items`.
		const index = items.findIndex((item) => moved.keys.has(ctx.getKey(item)));
		if (index === -1) return;
		revealed = moved;
		void untrack(() => reveal(index, () => ctx.moved === moved));
	});

	/**
	 * Brings a row into view with the least scroll, and leaves the focus where it is. It scrolls
	 * this list and nothing else: `scrollIntoView` also scrolls the page. The scroll is instant,
	 * because a mark that fades would be over before a smooth scroll gets to the row.
	 */
	async function reveal(index: number, isCurrent: () => boolean) {
		if (!listContext || !listElement) return;

		if (listContext.isVirtualized()) {
			// A list that just got its first rows measures them some frames later.
			for (let attempt = 0; attempt < 6 && isCurrent(); attempt += 1) {
				if (await listContext.scrollIndexIntoView(index)) return;
				await new Promise(requestAnimationFrame);
			}
			return;
		}

		const row = listContext.items.get(ctx.getKey(items[index]))?.element?.getBoundingClientRect();
		if (!row) return;
		const top = listElement.getBoundingClientRect().top + listElement.clientTop;
		const above = row.top - top;
		const below = row.bottom - top - listElement.clientHeight;
		const delta = above < 0 ? above : below > 0 ? Math.min(below, above) : 0;
		if (delta) listElement.scrollBy({ top: delta, behavior: 'instant' });
	}

	// Registered at init as well as reactively: effects do not run on the server, and the
	// move buttons build their accessible name from this. Without the init call the markup
	// would ship "Move selected to " and only gain the list's name after hydration.
	untrack(() => ctx.setLabel(side, label));

	$effect(() => {
		ctx.setLabel(side, label);
	});

	$effect(() => {
		ctx.setListContext(side, listContext ?? null);
		return () => ctx.setListContext(side, null);
	});

	$effect(() => {
		ctx.setListElement(side, listElement ?? null);
		return () => ctx.setListElement(side, null);
	});
</script>

{#snippet nothing()}{/snippet}

<ListBox
	bind:context={listContext}
	bind:element={listElement}
	{items}
	{virtualizer}
	{children}
	getItemKey={ctx.getKey}
	selectionMode="multiple"
	loop={false}
	disableFocusHandling={ctx.disabled}
	value={selection}
	onChange={(next) => ctx.setSelection(side, Array.from(next))}
	aria-label={ariaLabelledBy ? undefined : label}
	aria-labelledby={ariaLabelledBy}
	aria-keyshortcuts={ctx.moveShortcut ? shortcutName : undefined}
	emptyPlaceholder={emptyPlaceholder ?? nothing}
	class={className}
	data-side={side}
	data-empty={items.length === 0 ? 'true' : undefined}
/>
