import type { Snippet } from 'svelte';

type ServerRenderer = {
	global?: unknown;
	push?: (content: ServerRenderer) => void;
	constructor: unknown;
};
type ServerSnippet = (renderer: ServerRenderer) => void;

/**
 * A server snippet for a part that depends on children which come after it: a trail that folds
 * past a number of items knows how many there are only when the last one rendered. The server
 * writes the HTML from the top to the bottom and never comes back, thus without this the page
 * changes when it hydrates.
 *
 * It renders `snippet` one time. Then `again` tells whether the children changed what the
 * snippet wrote before them. If they did, that HTML is dropped, and the snippet renders a second
 * time. `again` also takes away what the children registered, because they register again.
 *
 * On the server, Svelte keeps the first value of a `$derived`: what the snippet reads must be a
 * getter or a function. Only for the server: a client build must drop the call.
 */
export function renderTwice(snippet: Snippet, again: () => boolean): Snippet {
	const render = snippet as unknown as ServerSnippet;
	return ((renderer: ServerRenderer) => {
		// The oldest Svelte of the peer range has another renderer: it renders one time.
		if (!renderer.global || !renderer.push) return render(renderer);
		const first = new (
			renderer.constructor as new (global: unknown, parent: ServerRenderer) => ServerRenderer
		)(renderer.global, renderer);
		render(first);
		if (again()) render(renderer);
		else renderer.push(first);
	}) as unknown as Snippet;
}
