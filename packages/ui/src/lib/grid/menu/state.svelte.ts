import type { GridMenuItem } from './index.js';

/** What the menus of a grid show. */
export class MenuPanels {
	open = $state.raw<
		| {
				kind: 'menu';
				items: GridMenuItem[];
				label: string;
				anchor: HTMLElement;
				/** Where the pointer was. Without it, the menu is at the anchor. */
				point: { x: number; y: number } | null;
		  }
		| { kind: 'columns'; anchor: HTMLElement }
		| null
	>(null);
	/** It changes after each change of the columns. */
	version = $state(0);
}
