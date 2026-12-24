import { getContext, setContext } from 'svelte';
import type { ToolbarOrientation } from '../types.js';

export type ToolbarContext = {
	readonly orientation: ToolbarOrientation;
	/** Reads the items again: a group calls it when its disabled state changes. */
	sync: () => void;
};

const TOOLBAR_KEY = Symbol('toolbar');

export function setToolbarContext(context: ToolbarContext) {
	setContext(TOOLBAR_KEY, context);
}

export function useToolbarContext(part: string): ToolbarContext {
	const context = getContext<ToolbarContext | undefined>(TOOLBAR_KEY);
	if (!context) throw new Error(`${part} must be used inside a Toolbar.Root`);
	return context;
}
