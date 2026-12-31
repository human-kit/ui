import { getContext, setContext } from 'svelte';
import type { CarouselContext } from '../types.js';
import type { CarouselState } from './carousel-state.svelte.js';

const KEY = Symbol('carousel');

export function setCarouselContext(context: CarouselState) {
	setContext(KEY, context);
}

/** The state of the closest carousel, for the parts. */
export function useCarouselState(part: string): CarouselState {
	const context = getContext<CarouselState | undefined>(KEY);
	if (!context) throw new Error(`${part} must be used within Carousel.Root.`);
	return context;
}

/** The context of the closest `Carousel.Root`, or `undefined`. */
export function getCarouselContext(): CarouselContext | undefined {
	return getContext<CarouselContext | undefined>(KEY);
}

/** The context of the closest `Carousel.Root`. It throws outside a carousel. */
export function useCarouselContext(part = 'useCarouselContext'): CarouselContext {
	return useCarouselState(part);
}
