import { getContext, setContext } from 'svelte';
import type { Readable } from 'svelte/store';

const KEY = Symbol('locale-provider');

/**
 * A context of its own for what a control says when it becomes pending, in the locale of the
 * provider. A button reads it with `getContext` alone, so it carries no words and no module.
 */
export const PENDING_ANNOUNCEMENT = 'hk-pending';
export type PendingAnnouncement = (name: string | null) => string;

export type LocaleContext = {
	locale: Readable<string | undefined>;
};

export function setLocaleContext(context: LocaleContext) {
	setContext(KEY, context);
}

export function getLocaleContext(): LocaleContext | undefined {
	return getContext<LocaleContext | undefined>(KEY);
}

export function useLocaleContext(): LocaleContext {
	const context = getLocaleContext();
	if (!context) {
		throw new Error('LocaleProvider must wrap component tree when using useLocaleContext.');
	}
	return context;
}

/**
 * @deprecated Use {@link getLocaleContext} instead — it is the primary API and
 * behaves identically (returns the context or `undefined` when no
 * `LocaleProvider` is present). This alias is kept only for backwards
 * compatibility and will be removed in a future major version.
 */
export function useLocaleContextOptional(): LocaleContext | undefined {
	return getLocaleContext();
}
