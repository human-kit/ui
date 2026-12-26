import type { Snippet } from 'svelte';
import Twice from './render-twice.svelte';

type ServerComponent = (renderer: unknown, props: Record<string, unknown>) => void;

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
 * The second render is the one that Svelte does for a `bind:` that a child changes. The compiler
 * of the application writes it, thus nothing here knows how the renderer of that version works.
 *
 * On the server, Svelte keeps the first value of a `$derived`: what the snippet reads must be a
 * getter or a function. A child that registers after an `await` comes too late for `again`: its
 * content is in the page, and the hydration corrects the rest. Only for the server: a client
 * build must drop the call.
 */
export function renderTwice(snippet: Snippet, again: () => boolean): Snippet {
	// A snippet and a component both get the renderer first. It only goes through here.
	return ((renderer: unknown) =>
		(Twice as unknown as ServerComponent)(renderer, { snippet, again })) as unknown as Snippet;
}
