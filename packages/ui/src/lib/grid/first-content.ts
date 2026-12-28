import type { Component, Snippet } from 'svelte';
import { render } from '#server-render';
import Content from './grid-content.svelte';

let made = 0;
/**
 * The HTML of a snippet or a component, on the server. In a browser it is `undefined`: the grid mounts the content
 * there. It is also `undefined` for content that waits for data, and the cell then shows its text.
 */
export function firstContent(
	context: Map<unknown, unknown>,
	ctx: unknown,
	snippet?: Snippet<[never]>,
	component?: Component<never>
): string | undefined {
	if (!render || !(snippet || component)) return undefined;
	try {
		const { body } = render(Content as Component<Record<string, unknown>>, {
			props: { box: { ctx, snippet, component } },
			context,
			// Two contents of one page must not have the same `$props.id()`.
			idPrefix: `hkg${(made = (made + 1) % 1e6)}`
		});
		// Nothing hydrates this HTML, so its marks are only weight.
		return body.replace(/<!--[\s\S]*?-->/g, '');
	} catch {
		return undefined;
	}
}
