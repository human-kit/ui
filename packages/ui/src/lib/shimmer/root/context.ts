import { getContext, setContext } from 'svelte';

const KEY = Symbol('shimmer');

export type ShimmerContext = {
	/** The work runs: the sweep moves and `Shimmer.Status` cycles. */
	readonly active: boolean;
	/**
	 * The sweep is at rest. It comes after `active` goes off, once the pass of the sweep in
	 * progress ends, thus the sweep does not stop in the middle of the text.
	 */
	readonly settled: boolean;
	/** The user asks for less motion (`prefers-reduced-motion: reduce`). Always off on the server. */
	readonly reducedMotion: boolean;
	/** The time of one pass of the sweep, in milliseconds. */
	readonly duration: number;
	/** The time (`Date.now()`) when the current run started: when `active` came on. */
	readonly startedAt: number;
	/** The time when the current run stopped, or `null` while it runs. */
	readonly endedAt: number | null;
};

export function setShimmerContext(context: ShimmerContext) {
	setContext(KEY, context);
}

export function getShimmerContext(): ShimmerContext | undefined {
	return getContext<ShimmerContext | undefined>(KEY);
}

export function useShimmerContext(part = 'Shimmer'): ShimmerContext {
	const context = getShimmerContext();
	if (!context) {
		throw new Error(`${part} must be used within Shimmer.Root.`);
	}
	return context;
}
