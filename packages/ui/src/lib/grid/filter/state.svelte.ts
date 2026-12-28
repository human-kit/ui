/** What the panels of a grid show. */
export class PanelState {
	open = $state.raw<{
		kind: 'column' | 'builder';
		id: string | undefined;
		anchor: HTMLElement;
	} | null>(null);
	/** It changes after each new filter. */
	version = $state(0);
}
