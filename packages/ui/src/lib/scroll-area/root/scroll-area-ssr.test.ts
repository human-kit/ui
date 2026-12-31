// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import NestedTest from './scroll-area-nested-test.svelte';
import SecondPassTest from './scroll-area-second-pass-test.svelte';
import ScrollAreaTest from './scroll-area-test.svelte';

function tag(body: string, id: string) {
	return new RegExp(`<div[^>]*data-testid="${id}"[^>]*>`).exec(body)?.[0] ?? '';
}

describe('ScrollArea SSR', () => {
	it('renders a scroller with no native scrollbar, thus hydration moves nothing', () => {
		const { body } = render(ScrollAreaTest, { props: {} });
		const viewport = tag(body, 'viewport');
		expect(viewport).toContain('overflow: hidden auto');
		expect(viewport).toContain('scrollbar-width: none');
		expect(viewport).toContain('height: 100px');
		expect(viewport).toContain('tabindex="0"');
		expect(viewport).toContain('role="region"');
		expect(body).toContain('<div data-scroll-area-content="true">');
		expect(tag(body, 'root')).toContain('--scroll-area-overflow-y-end: 0px');
	});

	it('brings the native scrollbar back for a page with no script, one time for each page', () => {
		for (let page = 0; page < 2; page++) {
			// Two areas.
			const { head, body } = render(NestedTest, { props: {} });
			expect(head.match(/<noscript>/g)).toHaveLength(1);
			expect(head.match(/@supports/g)).toHaveLength(1);
			expect(head).toContain(':where([data-scroll-area-viewport]){scrollbar-width:thin!important}');
			expect(body).not.toContain('noscript');
		}
	});

	it('keeps those rules when a part around the area renders it two times', () => {
		for (const before of [false, true]) {
			const { head, body } = render(SecondPassTest, { props: { before } });
			// The second render ran: the trail is folded.
			expect(body).toContain('data-collapsed="true"');
			expect(head.match(/<noscript>/g)).toHaveLength(1);
			expect(head.match(/@supports/g)).toHaveLength(1);
		}
	});

	it('renders the class of the content element', () => {
		const viewportProps = { contentClass: 'stack' };
		const { body } = render(ScrollAreaTest, { props: { viewportProps } });
		expect(body).toContain('<div class="stack" data-scroll-area-content="true">');
	});

	it('renders the scrollbars out of the flow, and hidden', () => {
		const { body } = render(ScrollAreaTest, { props: { orientation: 'both' } });
		for (const id of ['bar-x', 'bar-y']) {
			const bar = tag(body, id);
			expect(bar).toContain('position: absolute');
			expect(bar).toContain('visibility: hidden');
			expect(bar).toContain('aria-hidden="true"');
			expect(bar).not.toContain('data-visible');
		}
		expect(body).toContain('min-width: fit-content');
	});

	it('renders the scrollbar of the always mode', () => {
		const { body } = render(ScrollAreaTest, { props: { visibility: 'always' } });
		expect(tag(body, 'bar-y')).toContain('data-visible="true"');
		expect(tag(body, 'bar-y')).not.toContain('opacity: 0');
	});
});
