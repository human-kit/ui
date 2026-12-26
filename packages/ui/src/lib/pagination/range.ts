import type { PaginationPlace } from './types.js';

/**
 * The places of a row of pages: the first page, the last one, the current one with `siblings`
 * pages on each side, and a gap for the pages between them. There are always `5 + 2 * siblings`
 * places when the pages do not all fit, thus the row does not move when the page changes.
 */
export function paginationRange(page: number, count: number, siblings = 1): PaginationPlace[] {
	const run = (from: number, to: number): PaginationPlace[] =>
		Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => from + index);
	const places = 5 + 2 * siblings;
	if (count <= places) return run(1, count);
	// Near an end, the run goes to it and only the other side has a gap.
	const edge = places - 2;
	if (page <= edge - siblings) return [...run(1, edge), 'end-gap', count];
	if (page > count - edge + siblings) return [1, 'start-gap', ...run(count - edge + 1, count)];
	return [1, 'start-gap', ...run(page - siblings, page + siblings), 'end-gap', count];
}
