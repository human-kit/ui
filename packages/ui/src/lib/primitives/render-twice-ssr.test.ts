// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import { createServer } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import RenderTwiceTest from './render-twice-test.svelte';

/** The HTML without the markers of the hydration. */
const html = (body: string) => body.replace(/<!--[^]*?-->/g, '').replace(/>\s+</g, '><');

function twice(props: { children?: number; max?: number; broken?: boolean }) {
	const calls: string[] = [];
	const { body } = render(RenderTwiceTest, { props: { ...props, calls } });
	return { body: html(body), calls };
}

describe('renderTwice', () => {
	it('renders again when the children change what comes before them', () => {
		const { body, calls } = twice({ children: 3, max: 2 });
		expect(body).toBe('<p>before</p><b>3 of 2</b><i>0</i><i>1</i><i>2</i><p>after</p>');
		// `again` has only one turn: the second render is the last one.
		const children = ['child 0', 'child 1', 'child 2'];
		expect(calls).toEqual([...children, 'again', ...children]);
	});

	it('renders one time when they do not', () => {
		const { body, calls } = twice({ children: 1, max: 2 });
		expect(body).toBe('<p>before</p><b>0 of 2</b><i>0</i><p>after</p>');
		expect(calls).toEqual(['child 0', 'again']);
	});

	it('gives the error of a child to the application, and does not render it again', () => {
		const calls: string[] = [];
		const props = { broken: true, calls };
		expect(() => render(RenderTwiceTest, { props }).body).toThrow('broken child');
		expect(calls).toEqual(['child 0', 'child 1']);
	});

	/** What the server writes between the content of the part and what follows it. */
	const end = (body: string) =>
		body.slice(body.indexOf('</b>'), body.indexOf('<p>after')).replace(/\s/g, '');
	// The end of the `{#each}` and the end of the `{@render}`.
	const END = '</b><!--[--><!--]--><!---->';

	it('writes no marker that the client does not have', () => {
		const { body, head } = render(RenderTwiceTest, { props: { children: 0, calls: [] } });
		expect(end(body)).toBe(END);
		// The client of an old Svelte gives the blocks of the head to the components by their order.
		expect(head).toBe('');
	});

	// The dev server of an application compiles the server build with `hmr`, which writes a marker
	// after a component that is alone in its template.
	it('writes no such marker on a dev server either', async () => {
		const server = await createServer({
			configFile: false,
			logLevel: 'error',
			plugins: [svelte({ configFile: false, compilerOptions: { hmr: true, runes: true } })],
			server: { middlewareMode: true, ws: false, watch: null },
			optimizeDeps: { noDiscovery: true }
		});
		try {
			const { default: Test } = await server.ssrLoadModule(
				'/src/lib/primitives/render-twice-test.svelte'
			);
			const dev = await server.ssrLoadModule('svelte/server');
			const { body, head } = dev.render(Test, { props: { children: 0, calls: [] } });
			expect(end(body)).toBe(END);
			expect(head).toBe('');
			const twice = dev.render(Test, { props: { calls: [] } });
			expect(html(twice.body)).toBe(
				'<p>before</p><b>3 of 2</b><i>0</i><i>1</i><i>2</i><p>after</p>'
			);
			expect(twice.head).toBe('');
			// The second render leaves nothing of the first one: the same end as with one render.
			expect(twice.body.replace(/\s/g, '')).toContain('</i><!--]--><!----><p>after');
		} finally {
			await server.close();
		}
	}, 60_000);
});
