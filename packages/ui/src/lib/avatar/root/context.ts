import { getContext, setContext } from 'svelte';

const KEY = Symbol('avatar');

/** `loading` until the image answers, then `loaded` or `error`. `error` without a `src` too. */
export type AvatarStatus = 'loading' | 'loaded' | 'error';

export type AvatarContext = {
	status: AvatarStatus;
	setStatus: (status: AvatarStatus) => void;
	/** The `alt` of the image, thus the fallback can take its name. `undefined` without an image. */
	alt: string | undefined;
	setAlt: (alt: string | undefined) => void;
	/**
	 * Gives a getter for the `alt`, thus a new `alt` reaches the fallback with no effect to copy
	 * it. `undefined` removes it. A context without it gets the value through `setAlt`.
	 */
	setAltSource?: (source: (() => string | undefined) | undefined) => void;
	/** The root element, for a lazy image that waits for it to come into view. */
	readonly element: HTMLElement | null;
};

export function setAvatarContext(context: AvatarContext) {
	setContext(KEY, context);
}

export function getAvatarContext(): AvatarContext | undefined {
	return getContext<AvatarContext | undefined>(KEY);
}

export function useAvatarContext(part = 'Avatar'): AvatarContext {
	const context = getAvatarContext();
	if (!context) {
		throw new Error(`${part} must be used within Avatar.Root.`);
	}
	return context;
}
