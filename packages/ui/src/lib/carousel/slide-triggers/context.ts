import { getContext, setContext } from 'svelte';

const KEY = Symbol('carousel-slide-triggers');

export type SlideTriggersContext = {
	/** The slide triggers are a `tablist`. */
	readonly tabs: boolean;
};

export function setSlideTriggersContext(context: SlideTriggersContext) {
	setContext(KEY, context);
}

export function getSlideTriggersContext(): SlideTriggersContext | undefined {
	return getContext<SlideTriggersContext | undefined>(KEY);
}
