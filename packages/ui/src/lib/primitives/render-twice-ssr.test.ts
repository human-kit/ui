// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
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

	it('writes no marker that the client does not have', () => {
		const { body } = render(RenderTwiceTest, { props: { children: 0, calls: [] } });
		const between = body.slice(body.indexOf('</b>'), body.indexOf('<p>after'));
		// The end of the `{#each}` and the end of the `{@render}`.
		expect(between.replace(/\s/g, '')).toBe('</b><!--[--><!--]--><!---->');
	});
});
