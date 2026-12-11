import { getContext, setContext } from 'svelte';

/** The state that a checkable menu row shares with the Menu.ItemIndicator inside it. */
export type MenuItemCheckedContext = {
	/** Whether the row is checked. */
	readonly checked: boolean;
};

const MENU_ITEM_CHECKED_CONTEXT_KEY = Symbol('menu-item-checked');

export function setMenuItemCheckedContext(ctx: MenuItemCheckedContext) {
	setContext(MENU_ITEM_CHECKED_CONTEXT_KEY, ctx);
}

export function getMenuItemCheckedContext(): MenuItemCheckedContext | undefined {
	return getContext<MenuItemCheckedContext | undefined>(MENU_ITEM_CHECKED_CONTEXT_KEY);
}
