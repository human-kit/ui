import { getContext, setContext } from 'svelte';

/**
 * The roving tab stop of a toolbar: one control has `tabindex="0"`, the others `-1`. The arrow
 * keys move it (see `createKeyboardNavigation`), and a focus on a control moves it too.
 */
export class ComposerToolbarContext {
	tabStop: string | null = $state.raw(null);
	readonly #ids: string[] = [];

	/** Adds a control. The first control is the tab stop. Returns the function that removes it. */
	register(id: string): () => void {
		this.#ids.push(id);
		this.tabStop ??= id;
		return () => {
			const index = this.#ids.indexOf(id);
			if (index !== -1) this.#ids.splice(index, 1);
			if (this.tabStop === id) this.tabStop = this.#ids[0] ?? null;
		};
	}
}

const TOOLBAR_CONTEXT = Symbol('composer toolbar');

export function setComposerToolbarContext(context: ComposerToolbarContext) {
	return setContext(TOOLBAR_CONTEXT, context);
}

/** The context of the toolbar around a control, or `undefined` for a control outside one. */
export function getComposerToolbarContext(): ComposerToolbarContext | undefined {
	return getContext<ComposerToolbarContext | undefined>(TOOLBAR_CONTEXT);
}
