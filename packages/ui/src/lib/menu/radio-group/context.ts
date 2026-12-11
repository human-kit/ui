import { getContext, setContext } from 'svelte';

/** The state that Menu.RadioGroup shares with the Menu.RadioItem parts in it. */
export type MenuRadioGroupContext = {
	/** The value of the checked item, or `undefined` when no item is checked. */
	readonly value: string | undefined;
	/** The `closeOnSelect` value for the items that do not set their own. */
	readonly closeOnSelect: boolean | undefined;
	/** Whether the whole group is disabled. */
	readonly disabled: boolean;
	/** Checks the item with this value. */
	select: (value: string) => void;
};

const MENU_RADIO_GROUP_CONTEXT_KEY = Symbol('menu-radio-group');

export function setMenuRadioGroupContext(ctx: MenuRadioGroupContext) {
	setContext(MENU_RADIO_GROUP_CONTEXT_KEY, ctx);
}

export function useMenuRadioGroupContext(part: string): MenuRadioGroupContext {
	const ctx = getContext<MenuRadioGroupContext | undefined>(MENU_RADIO_GROUP_CONTEXT_KEY);
	if (!ctx) {
		throw new Error(`${part} must be used inside a Menu.RadioGroup`);
	}
	return ctx;
}
