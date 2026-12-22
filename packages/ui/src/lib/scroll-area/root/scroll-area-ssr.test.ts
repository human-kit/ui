// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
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
