import { afterEach, describe, expect, it } from 'vitest';
import { createRawSnippet, tick } from 'svelte';
import { render } from 'vitest-browser-svelte';
import '../../../../app.css';
import Content from './content.svelte';
import { setPage } from '../../test-stubs/app-state.svelte.js';
import { emitBeforeNavigate } from '../../test-stubs/app-navigation.js';

const children = createRawSnippet(() => ({
	render: () => `<div data-testid="page" style="height: 6000px">A long page</div>`
}));

const pane = () => document.querySelector<HTMLElement>('[data-testid="page"]')!.parentElement!;

// The pane scrolls when its card has a height, as the fixed frame gives it.
async function mount(path: string) {
	setPage({ pathname: path });
	await render(Content, { props: { children } });
	await tick();
	pane().parentElement!.style.height = '400px';
}

/**
 * What the router does for a move to `to`. A change of page reaches `beforeNavigate`, and a
 * change of the fragment alone does not. Back and forward fire `popstate` first.
 */
async function go(
	type: 'link' | 'popstate',
	from: string,
	to: string,
	options: { hashOnly?: boolean } = {}
): Promise<void> {
	const url = (path: string) => new URL(`http://localhost${path}`);
	if (type === 'popstate') window.dispatchEvent(new PopStateEvent('popstate'));
	if (!options.hashOnly) {
		emitBeforeNavigate({ type, from: { url: url(from) }, to: { url: url(to) } });
	}
	setPage({ pathname: to });
	await tick();
}

afterEach(() => setPage({ pathname: '/' }));

describe('Frame.Content scroll position', () => {
	it('opens a page that the reader follows a link to at the top', async () => {
		await mount('/docs/a');
		pane().scrollTop = 1500;
		expect(pane().scrollTop).toBe(1500);

		await go('link', '/docs/a', '/docs/b');

		expect(pane().scrollTop).toBe(0);
	});

	it('puts the reader back where they were when they go Back to a page', async () => {
		await mount('/docs/a');
		pane().scrollTop = 1500;

		await go('link', '/docs/a', '/docs/b');
		await go('popstate', '/docs/b', '/docs/a');

		await expect.poll(() => pane().scrollTop).toBe(1500);
	});

	it('puts the reader back where they were when they go Back from a fragment', async () => {
		await mount('/docs/a');
		pane().scrollTop = 900;

		// A link to a heading: the router changes the address only, and the pane moves.
		await go('link', '/docs/a', '/docs/a#x', { hashOnly: true });
		pane().scrollTop = 4000;
		await go('popstate', '/docs/a#x', '/docs/a', { hashOnly: true });

		await expect.poll(() => pane().scrollTop).toBe(900);
	});

	it('goes to the top of a page that has not been visited, also on Back', async () => {
		await mount('/docs/b');
		pane().scrollTop = 800;

		await go('popstate', '/docs/b', '/docs/c');

		expect(pane().scrollTop).toBe(0);
	});
});
