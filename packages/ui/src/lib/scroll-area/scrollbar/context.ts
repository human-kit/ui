import { getContext, setContext } from 'svelte';
import type { Axis } from '../root/state.svelte.js';

const KEY = Symbol('scroll-area-scrollbar');

/** The axis of the scrollbar, for its thumb. */
export type ScrollbarContext = { readonly axis: Axis };

export function setScrollbarContext(context: ScrollbarContext) {
	setContext(KEY, context);
}

export function useScrollbarContext(part: string): ScrollbarContext {
	const context = getContext<ScrollbarContext | undefined>(KEY);
	if (!context) {
		throw new Error(`${part} must be used within ScrollArea.Scrollbar.`);
	}
	return context;
}
