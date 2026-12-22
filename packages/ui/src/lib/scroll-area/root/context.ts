import { getContext, setContext } from 'svelte';
import type { ScrollAreaContext } from '../types.js';
import type { ScrollAreaState } from './state.svelte.js';

const KEY = Symbol('scroll-area');

export function setScrollAreaContext(context: ScrollAreaState) {
	setContext(KEY, context);
}

/** The state of the closest area. */
export function getScrollAreaContext(): ScrollAreaContext | undefined {
	return getContext<ScrollAreaContext | undefined>(KEY);
}

export function useScrollAreaContext(part = 'ScrollArea'): ScrollAreaState {
	const context = getContext<ScrollAreaState | undefined>(KEY);
	if (!context) {
		throw new Error(`${part} must be used within ScrollArea.Root.`);
	}
	return context;
}
