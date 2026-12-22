import { getContext, setContext } from 'svelte';
import type { ScrollAreaState } from './state.svelte.js';

const KEY = Symbol('scroll-area');

export function setScrollAreaContext(context: ScrollAreaState) {
	setContext(KEY, context);
}

export function getScrollAreaContext(): ScrollAreaState | undefined {
	return getContext<ScrollAreaState | undefined>(KEY);
}

export function useScrollAreaContext(part = 'ScrollArea'): ScrollAreaState {
	const context = getScrollAreaContext();
	if (!context) {
		throw new Error(`${part} must be used within ScrollArea.Root.`);
	}
	return context;
}
