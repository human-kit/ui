import { getContext, setContext } from 'svelte';

const KEY = Symbol('carousel-indicators');

export type IndicatorsContext = {
	/** The indicators are a `tablist`. */
	readonly tabs: boolean;
};

export function setIndicatorsContext(context: IndicatorsContext) {
	setContext(KEY, context);
}

export function getIndicatorsContext(): IndicatorsContext | undefined {
	return getContext<IndicatorsContext | undefined>(KEY);
}
