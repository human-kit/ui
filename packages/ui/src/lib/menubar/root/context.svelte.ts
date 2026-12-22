import { getContext, setContext } from 'svelte';
import { isRtl } from '../../internal/rtl.js';
import { VersionedMap } from '../../primitives/versioned-collections.svelte.js';
import type {
	MenuChangeReason,
	MenuContext,
	MenuOpenChangeDetails,
	MenuOpenFocusIntent
} from '../../menu/index.js';

export type MenubarValue = string | number;

export type MenubarOrientation = 'horizontal' | 'vertical';

/**
 * `hover` and `keyboard` are moves from an open menu to a different one. `history` is a close
 * because the user goes back or forward in the browser.
 */
export type MenubarChangeReason = MenuChangeReason | 'hover' | 'keyboard' | 'history';

export type MenubarChangeDetails = {
	/** What caused the change. */
	reason: MenubarChangeReason;
	/** The event that caused the change. */
	event?: Event;
	/** Stops the change: the open menu stays as it is. */
	cancel: () => void;
	/** Whether `cancel` ran. */
	readonly isCanceled: boolean;
};

/** One menu of the bar, as its trigger registers it. */
export type MenubarEntry = {
	readonly value: MenubarValue;
	readonly menu: MenuContext;
	readonly element: HTMLElement | null;
	readonly disabled: boolean;
};

type MenubarOptions = {
	getValue: () => MenubarValue | null;
	setValue: (value: MenubarValue | null) => void;
	onChange: (value: MenubarValue | null, details: MenubarChangeDetails) => void;
	getOrientation: () => MenubarOrientation;
	getLoop: () => boolean;
	getDisabled: () => boolean;
	getElement: () => HTMLElement | null;
};

const TYPEAHEAD_RESET_MS = 500;

function createDetails(reason: MenubarChangeReason, event?: Event): MenubarChangeDetails {
	let isCanceled = false;
	return {
		reason,
		event,
		cancel: () => {
			isCanceled = true;
		},
		get isCanceled() {
			return isCanceled;
		}
	};
}

/** The side of `target` that a menu key acts on, or `null` for a key press with a modifier. */
function plainKey(event: KeyboardEvent): string | null {
	return event.ctrlKey || event.metaKey || event.altKey ? null : event.key;
}

/** Closes a menu and the submenus that are open in it, and moves no focus. */
function closeQuietly(menu: MenuContext) {
	if (menu.activeChild) closeQuietly(menu.activeChild);
	menu.close('sibling-open');
}

/**
 * The state of a menubar: which menu is open, which trigger is the tab stop, and the moves
 * between the menus. Each menu itself is a `Menu`, which does everything inside its panel.
 */
export class MenubarContext {
	readonly #options: MenubarOptions;
	readonly #entries = new VersionedMap<MenubarValue, MenubarEntry>();
	/** The trigger that had the focus last. */
	#current = $state<MenubarValue | null>(null);
	#switching = false;
	/** The last move between two open menus. */
	#move = $state.raw<{ from: MenubarValue; to: MenubarValue } | null>(null);
	#search = '';
	#searchTimer: ReturnType<typeof setTimeout> | undefined;

	constructor(options: MenubarOptions) {
		this.#options = options;
	}

	get value() {
		return this.#options.getValue();
	}
	get orientation() {
		return this.#options.getOrientation();
	}
	get disabled() {
		return this.#options.getDisabled();
	}

	get rtl() {
		return isRtl(this.#options.getElement());
	}

	/** The one trigger in the tab order: the last one with the focus, or the first enabled one. */
	readonly tabStop = $derived.by(() => {
		const current = this.#current === null ? undefined : this.#entries.get(this.#current);
		if (current && !current.disabled) return current.value;
		for (const entry of this.#entries.values()) if (!entry.disabled) return entry.value;
		return null;
	});

	register(entry: MenubarEntry) {
		this.#entries.set(entry.value, entry);
		return () => {
			if (this.#entries.get(entry.value) === entry) this.#entries.delete(entry.value);
		};
	}

	setCurrent(value: MenubarValue) {
		this.#current = value;
	}

	/** Takes the open state of one menu. */
	setOpen(value: MenubarValue, open: boolean) {
		if (open) this.#current = value;
		else if (this.value !== value) return;
		if (!this.#switching) this.#move = null;
		this.#options.setValue(open ? value : null);
	}

	/** Tells the consumer that a menu opens or closes. A move between two menus is one change. */
	report(value: MenubarValue | null, details: MenubarChangeDetails) {
		if (!this.#switching) this.#options.onChange(value, details);
	}

	/**
	 * Whether a menu opened, or goes out, because of a move between two open menus. A submenu of the
	 * new menu opens later, thus it is not a part of the move.
	 */
	isSwitching(value: MenubarValue, isSubmenu: boolean) {
		const move = this.#move;
		if (!move || move.to !== this.value) return false;
		return value === move.from || (value === move.to && !isSubmenu);
	}

	/** Opens the menu of `next`, and closes the one that is open. */
	switchTo(
		next: MenubarEntry,
		reason: MenubarChangeReason,
		intent: MenuOpenFocusIntent | null,
		event?: Event
	) {
		const before = this.value;
		if (before === null || before === next.value) return;
		const details = createDetails(reason, event);
		this.#options.onChange(next.value, details);
		if (details.isCanceled) return;
		const open = this.#entries.get(before);
		this.#switching = true;
		try {
			if (open) closeQuietly(open.menu);
			// The consumer can refuse the close of the open menu. Two menus are never open together.
			if (this.value !== null && open) return;
			if (intent) {
				// Between the two panels the focus is on the trigger, thus a key that the user holds is
				// not lost.
				next.element?.focus();
				next.menu.requestOpenFocus(intent);
			}
			next.menu.open('trigger-press', event);
			if (this.value === next.value) this.#move = { from: before, to: next.value };
		} finally {
			this.#switching = false;
			// One of the two menus refused: the consumer must know which one is open.
			if (this.value !== next.value) this.#options.onChange(this.value, details);
		}
	}

	/** Closes the open menu because the user goes back or forward in the browser. */
	closeForHistory(event: Event) {
		const open = this.value === null ? undefined : this.#entries.get(this.value);
		if (!open) return;
		const details = createDetails('history', event);
		this.#options.onChange(null, details);
		if (details.isCanceled) return;
		this.#switching = true;
		try {
			if (open.menu.activeChild) closeQuietly(open.menu.activeChild);
			// This reason gives the focus back to the trigger.
			open.menu.close('imperative-action', event);
		} finally {
			this.#switching = false;
			if (this.value !== null) this.#options.onChange(this.value, details);
		}
	}

	/**
	 * A press outside an open menu closes it, and `clickOutside` takes the `click` of that press.
	 * When the press is on a different trigger of the bar, such as a tap, it opens that menu.
	 * Returns whether it did.
	 */
	redirectPress(details: MenuOpenChangeDetails): boolean {
		if (details.reason !== 'outside-press' || !(details.event?.target instanceof Node))
			return false;
		const target = details.event.target;
		const next = this.#ordered().find((entry) => entry.element?.contains(target));
		if (!next) return false;
		details.cancel();
		// The press would move the focus to the trigger after the panel takes it.
		details.event.preventDefault();
		this.switchTo(next, 'trigger-press', null, details.event);
		return true;
	}

	/** The enabled menus, in the order of the page. */
	#ordered(): MenubarEntry[] {
		return Array.from(this.#entries.values())
			.filter((entry) => entry.element && !entry.disabled)
			.sort((a, b) =>
				a.element!.compareDocumentPosition(b.element!) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
			);
	}

	/** Goes to a menu: opens it when a menu is open, or only moves the focus to its trigger. */
	#go(entry: MenubarEntry | undefined, event: Event) {
		if (!entry) return;
		if (this.value === null) entry.element?.focus();
		else this.switchTo(entry, 'keyboard', 'first', event);
	}

	/** Goes to the next menu, or to the previous one. */
	move(step: 1 | -1, event: Event) {
		const entries = this.#ordered();
		const from = entries.findIndex((entry) => entry.value === (this.value ?? this.#current));
		let to = from + step;
		if (to < 0 || to >= entries.length) {
			if (!this.#options.getLoop()) return;
			to = (to + entries.length) % entries.length;
		}
		this.#go(entries[to], event);
	}

	#typeahead(char: string, event: Event) {
		clearTimeout(this.#searchTimer);
		this.#searchTimer = setTimeout(() => (this.#search = ''), TYPEAHEAD_RESET_MS);
		this.#search += char.toLowerCase();
		// The same character again goes to the next menu that starts with it.
		const repeated = this.#search === this.#search[0].repeat(this.#search.length);
		const search = repeated ? this.#search[0] : this.#search;
		const entries = this.#ordered();
		const from = entries.findIndex((entry) => entry.value === this.#current);
		// A longer text can still be the name of the current trigger, thus the search starts there.
		const start = repeated ? from + 1 : Math.max(from, 0);
		const match = [...entries.slice(start), ...entries.slice(0, start)].find(({ element }) =>
			(element!.dataset.textValue ?? element!.textContent ?? '')
				.trim()
				.toLowerCase()
				.startsWith(search)
		);
		this.#go(match, event);
	}

	/** The keys of a trigger. */
	handleTriggerKeydown(event: KeyboardEvent, entry: MenubarEntry) {
		if (event.defaultPrevented) return;
		const key = plainKey(event);
		if (key === null) return;
		const [forward, back] = this.rtl ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
		const vertical = this.orientation === 'vertical';
		const open = (intent: MenuOpenFocusIntent) => {
			if (entry.menu.isOpen) {
				if (intent === 'first') entry.menu.keyboardNav.focusFirst();
				else entry.menu.keyboardNav.focusLast();
				return;
			}
			entry.menu.requestOpenFocus(intent);
			entry.menu.open('trigger-press', event);
		};

		if (key === (vertical ? 'ArrowDown' : forward)) this.move(1, event);
		else if (key === (vertical ? 'ArrowUp' : back)) this.move(-1, event);
		else if (key === 'Home') this.#go(this.#ordered()[0], event);
		else if (key === 'End') this.#go(this.#ordered().at(-1), event);
		else if (key === 'Enter' || key === ' ' || key === (vertical ? forward : 'ArrowDown'))
			open('first');
		else if (!vertical && key === 'ArrowUp') open('last');
		else if (key.length === 1) return this.#typeahead(key, event);
		else return;
		event.preventDefault();
	}

	/**
	 * The arrow keys of a panel that go out of it: to the next menu, to the previous one, or back
	 * to the trigger of a vertical bar. In a right-to-left page it also gives the submenus their
	 * two keys, because `Menu` has them for the left-to-right direction only.
	 * It runs before the keys of `Menu`.
	 */
	handleContentKeydown(event: KeyboardEvent, menu: MenuContext) {
		const key = plainKey(event);
		const isForward = key === (this.rtl ? 'ArrowLeft' : 'ArrowRight');
		if (!isForward && key !== (this.rtl ? 'ArrowRight' : 'ArrowLeft')) return;
		// A field or a widget in the panel keeps its arrow keys.
		const target = event.target as HTMLElement;
		if (target !== event.currentTarget && !target.closest('[role^="menuitem"]')) return;

		const vertical = this.orientation === 'vertical';
		if (isForward) {
			const submenuTrigger = target.closest<HTMLElement>('[data-submenu-trigger]');
			if (submenuTrigger) {
				if (!this.rtl) return;
				menu.selectItem(readItemId(submenuTrigger), event);
			} else if (vertical) return;
			else this.move(1, event);
		} else if (menu.parent) {
			if (!this.rtl) return;
			menu.close('submenu-back', event);
		} else if (vertical) menu.close('submenu-back', event);
		else this.move(-1, event);
		event.preventDefault();
		event.stopPropagation();
	}

	destroy() {
		clearTimeout(this.#searchTimer);
	}
}

/** The id of a menu item, in the type that `Menu` registered it with. */
function readItemId(item: HTMLElement): string | number {
	const { itemId = '', itemIdType } = item.dataset;
	return itemIdType === 'number' ? Number(itemId) : itemId;
}

const MENUBAR_CONTEXT_KEY = Symbol('menubar');

export function setMenubarContext(context: MenubarContext): MenubarContext {
	return setContext(MENUBAR_CONTEXT_KEY, context);
}

export function useMenubarContext(part: string): MenubarContext {
	const context = getContext<MenubarContext | undefined>(MENUBAR_CONTEXT_KEY);
	if (!context) throw new Error(`${part} must be used inside a Menubar.Root`);
	return context;
}

/** What `Menubar.Menu` gives to its trigger and to its panel. */
export type MenubarMenuContext = {
	readonly value: MenubarValue;
	readonly disabled: boolean;
	/** The id of the trigger, which names the panel. */
	triggerId: string;
};

const MENUBAR_MENU_CONTEXT_KEY = Symbol('menubar-menu');

export function setMenubarMenuContext(context: MenubarMenuContext): MenubarMenuContext {
	return setContext(MENUBAR_MENU_CONTEXT_KEY, context);
}

export function useMenubarMenuContext(part: string): MenubarMenuContext {
	const context = getContext<MenubarMenuContext | undefined>(MENUBAR_MENU_CONTEXT_KEY);
	if (!context) throw new Error(`${part} must be used inside a Menubar.Menu`);
	return context;
}
