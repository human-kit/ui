import { getContext, setContext } from 'svelte';
import type { LocalizedTable } from '../../internal/localized-strings.js';
import type { PaginationContext, PaginationRootProps } from '../types.js';

/** What the parts read: the state for everyone, and what only they need. */
export type PaginationInternals = PaginationContext & {
	readonly href: PaginationRootProps['href'];
	readonly disabled: boolean;
	/** A string of the library in the locale of the page, with its numbers. */
	text: (table: LocalizedTable, values?: Record<string, number | undefined>) => string;
	number: (value: number) => string;
};

const KEY = Symbol('pagination');

export const setPaginationContext = (context: PaginationInternals) => setContext(KEY, context);

export function usePagination(part: string): PaginationInternals {
	const context = getContext<PaginationInternals | undefined>(KEY);
	if (!context) throw new Error(`Pagination.${part} must be used inside a Pagination.Root`);
	return context;
}

/** The state of the pagination around a part of your own. */
export const getPaginationContext = (): PaginationContext => usePagination('Root');
