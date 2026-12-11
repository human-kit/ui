import { getContext, setContext } from 'svelte';

/**
 * The surface that a list inside it closes when the user picks an option: a menu panel.
 *
 * A `ListBox` (alone, or in an `Autocomplete`) put in a `Menu.Content` takes the place of the menu
 * items, and a pick there must close the menu as a `Menu.RadioItem` does. The list reads the host
 * from the context, thus it does not import the menu.
 *
 * An overlay with its own list (the panel of a `Select` or a `ComboBox`, a popover, a dialog)
 * clears the host for its content: a pick there closes that overlay alone, not the menu around it.
 */
export type SelectionHost = {
	/** The default for a single selection: the `closeOnSelect` value of the menu. */
	readonly closeOnSelect: boolean;
	/** Closes the host after a pick, with the event of the pick when there is one. */
	close: (event?: Event) => void;
};

const SELECTION_HOST_KEY = Symbol('hk-selection-host');

/** Gives the host to the content below. Give `null` to clear it. Call during component init. */
export function setSelectionHost(host: SelectionHost | null) {
	setContext(SELECTION_HOST_KEY, host);
}

/** The nearest host above the component, or `null`. Call during component init. */
export function getSelectionHost(): SelectionHost | null {
	return getContext<SelectionHost | null | undefined>(SELECTION_HOST_KEY) ?? null;
}
