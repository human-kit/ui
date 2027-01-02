import type { CollapsibleContext } from './context.js';

/**
 * Counts the panels of a `Collapsible.Root` for a trigger that must not announce a state that
 * controls nothing. A root has this only when a part asks for it, so a plain collapsible pays
 * nothing.
 *
 * `missing` is false until the trigger has mounted. A panel mounts after the trigger in the same
 * flush, so the server and the first client render both keep the state on.
 */
export class PanelRegistry {
	#count = 0;
	missing = $state.raw(false);

	/** The trigger calls this after it mounts: with no panel by then, `missing` turns on. */
	check() {
		this.missing = this.#count === 0;
	}

	/** A panel calls this when it mounts. The result removes it. */
	add() {
		this.#count++;
		this.missing = false;
		return () => {
			this.#count--;
			this.missing = this.#count === 0;
		};
	}
}

/** The registry of a root. The first part that needs it makes it. */
export function panelsOf(context: CollapsibleContext): PanelRegistry {
	return (context.panels ??= new PanelRegistry());
}
