import { createRawSnippet } from 'svelte';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { byTestId, frames, measured } from '../../test-utils/scroll-area.js';
import ScrollAreaTest from '../root/scroll-area-test.svelte';

const html = (markup: string) => createRawSnippet(() => ({ render: () => markup }));

beforeEach(async () => {
	await userEvent.hover(document.documentElement, { position: { x: 400, y: 880 } });
});

describe('ScrollArea.Viewport', () => {
	it('is a native scroller with no native scrollbar', async () => {
		await render(ScrollAreaTest);
		await measured();
		const viewport = byTestId('viewport');
		expect(getComputedStyle(viewport).overflowY).toBe('auto');
		expect(getComputedStyle(viewport).scrollbarWidth).toBe('none');
		expect(viewport.offsetWidth - viewport.clientWidth).toBe(0);
	});

	it('gives the content element a class, for a layout of its children', async () => {
		const content = html('<i style="height: 60px">a</i>');
		const screen = await render(ScrollAreaTest, {
			content,
			viewportProps: { contentClass: 'stack' }
		});
		const wrapper = byTestId('viewport').firstElementChild!;
		expect(wrapper.className).toBe('stack');
		expect(byTestId('viewport').hasAttribute('contentclass')).toBe(false);
		await screen.rerender({ viewportProps: { contentClass: 'other' } });
		expect(wrapper.className).toBe('other');
		await screen.rerender({ viewportProps: {} });
		expect(wrapper.className).toBe('');
	});

	it('scrolls with the keyboard', async () => {
		await render(ScrollAreaTest, { height: 1000 });
		await measured();
		const viewport = byTestId('viewport');
		await userEvent.tab();
		expect(document.activeElement).toBe(viewport);
		expect(viewport.matches(':focus-visible')).toBe(true);
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => viewport.scrollTop).toBeGreaterThan(20);
		await userEvent.keyboard('{End}');
		await expect.poll(() => viewport.scrollTop).toBe(900);
		await userEvent.keyboard('{Home}');
		await expect.poll(() => viewport.scrollTop).toBe(0);
	});

	it('is a region only with a name, and a role or a tabindex of the consumer stands', async () => {
		const screen = await render(ScrollAreaTest, { viewportProps: { 'aria-label': 'Log' } });
		await measured();
		const viewport = byTestId('viewport');
		expect(viewport.getAttribute('role')).toBe('region');
		await screen.rerender({ viewportProps: {} });
		expect(viewport.hasAttribute('role')).toBe(false);
		await screen.rerender({
			viewportProps: { 'aria-label': 'Log', role: 'log', tabindex: -1 }
		});
		expect(viewport.getAttribute('role')).toBe('log');
		expect(viewport.tabIndex).toBe(-1);
	});

	it('wraps a text at the width of the area, and sees a wide content that comes later', async () => {
		const text = 'word '.repeat(60);
		const screen = await render(ScrollAreaTest, {
			orientation: 'both',
			content: html(`<p style="margin: 0">${text}</p>`)
		});
		await measured();
		expect(byTestId('root').hasAttribute('data-has-overflow-x')).toBe(false);
		await screen.rerender({
			content: html(`<pre style="margin: 0; height: 10px">${'x'.repeat(200)}</pre>`)
		});
		await expect.poll(() => byTestId('root').hasAttribute('data-has-overflow-x')).toBe(true);
	});

	it('sees a text that grows', async () => {
		const content = html('<p style="margin: 0"></p>');
		await render(ScrollAreaTest, { content });
		await frames();
		expect(byTestId('root').hasAttribute('data-has-overflow-y')).toBe(false);
		document.querySelector('p')!.textContent = 'word '.repeat(300);
		await measured();
	});

	it('gives its element and calls the scroll handler', async () => {
		const onscroll = vi.fn();
		await render(ScrollAreaTest, { viewportProps: { onscroll } });
		await measured();
		byTestId('viewport').scrollTop = 10;
		await expect.poll(() => onscroll.mock.calls.length).toBe(1);
	});
});
