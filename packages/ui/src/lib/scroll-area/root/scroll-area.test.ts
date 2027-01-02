import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import { byTestId, frames, measured, thumbOffset } from '../../test-utils/scroll-area.js';
import ScrollAreaTest from './scroll-area-test.svelte';

function variable(name: string) {
	return byTestId('root').style.getPropertyValue(`--scroll-area-${name}`);
}

beforeEach(async () => {
	// The real pointer can be over the area from an earlier test.
	await userEvent.hover(document.documentElement, { position: { x: 400, y: 880 } });
});

afterEach(() => vi.restoreAllMocks());

describe('ScrollArea.Root', () => {
	it('shows the edges with hidden content', async () => {
		await render(ScrollAreaTest);
		await measured();
		const root = byTestId('root');
		const viewport = byTestId('viewport');
		expect(root.hasAttribute('data-has-overflow-x')).toBe(false);
		expect(root.hasAttribute('data-overflow-y-start')).toBe(false);
		expect(root.getAttribute('data-overflow-y-end')).toBe('true');
		expect(viewport.getAttribute('data-overflow-y-end')).toBe('true');
		expect(variable('overflow-y-start')).toBe('0px');

		viewport.scrollTop = 30;
		await expect.poll(() => root.getAttribute('data-overflow-y-start')).toBe('true');
		expect(variable('overflow-y-start')).toBe('30px');
		// The variables tell only the last pixels before an edge.
		expect(variable('overflow-y-end')).toBe('100px');

		viewport.scrollTop = 400;
		await expect.poll(() => root.hasAttribute('data-overflow-y-end')).toBe(false);
		expect(variable('overflow-y-end')).toBe('0px');
		expect(root.getAttribute('data-overflow-y-start')).toBe('true');
	});

	it('writes nothing while the content scrolls away from its edges', async () => {
		await render(ScrollAreaTest, { height: 5000, visibility: 'auto' });
		await measured();
		const viewport = byTestId('viewport');
		// On a slow machine, the time between two frames can be the end of a scroll.
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
		viewport.scrollTop = 1000;
		await expect.poll(() => byTestId('root').hasAttribute('data-scrolling')).toBe(true);
		const records: string[] = [];
		const observer = new MutationObserver((list) =>
			records.push(...list.map((record) => String(record.attributeName)))
		);
		observer.observe(byTestId('root'), { attributes: true, subtree: true });
		for (let top = 1010; top < 1100; top += 10) {
			viewport.scrollTop = top;
			await frames(1);
		}
		observer.disconnect();
		vi.useRealTimers();
		expect(records).toEqual([]);
	});

	it('has no scrollbar and no tab stop while the content fits', async () => {
		const screen = await render(ScrollAreaTest, { height: 50, visibility: 'auto' });
		const viewport = byTestId('viewport');
		await expect.poll(() => viewport.hasAttribute('tabindex')).toBe(false);
		expect(getComputedStyle(byTestId('bar-y')).visibility).toBe('hidden');
		expect(byTestId('bar-y').hasAttribute('data-visible')).toBe(false);

		await screen.rerender({ height: 400 });
		await expect.poll(() => byTestId('bar-y').getAttribute('data-visible')).toBe('true');
		expect(viewport.tabIndex).toBe(0);
		expect(getComputedStyle(byTestId('bar-y')).visibility).toBe('visible');
	});

	it('keeps the tab stop of a viewport that has the focus when the content gets short', async () => {
		const screen = await render(ScrollAreaTest);
		await measured();
		const viewport = byTestId('viewport');
		viewport.focus();
		await screen.rerender({ height: 20 });
		await expect.poll(() => viewport.hasAttribute('data-has-overflow-y')).toBe(false);
		await frames();
		expect(document.activeElement).toBe(viewport);
	});

	it('follows a new size of the viewport and of the content', async () => {
		const screen = await render(ScrollAreaTest, { height: 400 });
		await expect.poll(() => byTestId('thumb-y').offsetHeight).toBe(25);
		await screen.rerender({ height: 200 });
		await expect.poll(() => byTestId('thumb-y').offsetHeight).toBe(50);
		await screen.rerender({ height: 200, viewportHeight: 150 });
		await expect.poll(() => byTestId('thumb-y').offsetHeight).toBe(113);
	});

	it('changes the direction', async () => {
		const screen = await render(ScrollAreaTest, { width: 600, orientation: 'vertical' });
		await measured();
		expect(byTestId('root').hasAttribute('data-has-overflow-x')).toBe(false);
		expect(getComputedStyle(byTestId('viewport')).overflowX).toBe('hidden');
		await screen.rerender({ orientation: 'both' });
		await expect.poll(() => byTestId('root').hasAttribute('data-has-overflow-x')).toBe(true);
		expect(getComputedStyle(byTestId('viewport')).overflowX).toBe('auto');
		expect(byTestId('root').getAttribute('data-orientation')).toBe('both');
	});

	it('passes the other props, and joins the style', async () => {
		const onpointerenter = vi.fn();
		await render(ScrollAreaTest, {
			id: 'area',
			class: 'box',
			style: 'margin: 3px',
			onpointerenter
		});
		const root = byTestId('root');
		expect(root.id).toBe('area');
		expect(root.className).toBe('box');
		expect(root.style.margin).toBe('3px');
		expect(root.style.position).toBe('relative');
		await userEvent.hover(root);
		expect(onpointerenter).toHaveBeenCalledTimes(1);
	});

	it('has no axe violation, with and without overflow', async () => {
		const screen = await render(ScrollAreaTest, { orientation: 'both', width: 500 });
		await measured();
		expect(await axeViolations()).toBe('');
		await screen.rerender({ height: 10, width: 10 });
		await frames();
		expect(await axeViolations()).toBe('');
	});

	it('stops to observe when it goes', async () => {
		const screen = await render(ScrollAreaTest);
		await measured();
		const viewport = byTestId('viewport');
		viewport.scrollTop = 50;
		await frames();
		const disconnect = vi.spyOn(ResizeObserver.prototype, 'disconnect');
		const remove = vi.spyOn(viewport, 'removeEventListener');
		const thumb = byTestId('thumb-y');
		expect(thumb.getAnimations()).toHaveLength(1);
		await screen.rerender({ mounted: false });
		expect(disconnect).toHaveBeenCalled();
		expect(remove).toHaveBeenCalledWith('scroll', expect.any(Function));
		expect(thumb.getAnimations()).toHaveLength(0);
	});
});

describe('ScrollArea visibility', () => {
	const shown = (axis = 'y') => byTestId(`bar-${axis}`).getAttribute('data-visible') === 'true';

	it('hover: shows while the pointer is over the area, and while it scrolls', async () => {
		await render(ScrollAreaTest, { hideDelay: 50 });
		await measured();
		expect(shown()).toBe(false);
		expect(getComputedStyle(byTestId('bar-y')).opacity).toBe('0');
		expect(getComputedStyle(byTestId('bar-y')).pointerEvents).toBe('none');

		await userEvent.hover(byTestId('viewport'));
		await expect.poll(() => shown()).toBe(true);
		expect(byTestId('root').getAttribute('data-hovered')).toBe('true');
		expect(getComputedStyle(byTestId('bar-y')).opacity).toBe('1');
		await userEvent.hover(document.documentElement, { position: { x: 400, y: 880 } });
		expect(byTestId('root').hasAttribute('data-hovered')).toBe(false);
		await expect.poll(() => shown()).toBe(false);

		byTestId('viewport').scrollTop = 40;
		await expect.poll(() => shown()).toBe(true);
		await expect.poll(() => shown()).toBe(false);
	});

	it('hover: a touch does not show the scrollbar', async () => {
		await render(ScrollAreaTest);
		await measured();
		byTestId('root').dispatchEvent(
			new PointerEvent('pointerenter', { pointerType: 'touch', pointerId: 9 })
		);
		await frames();
		expect(shown()).toBe(false);
	});

	it('scroll: shows only the scrollbar of the direction that scrolls', async () => {
		await render(ScrollAreaTest, {
			visibility: 'scroll',
			orientation: 'both',
			width: 500,
			hideDelay: 50
		});
		await measured();
		await userEvent.hover(byTestId('viewport'));
		expect(shown()).toBe(false);
		byTestId('viewport').scrollTop = 40;
		await expect.poll(() => shown('y')).toBe(true);
		expect(byTestId('bar-y').getAttribute('data-scrolling')).toBe('true');
		expect(shown('x')).toBe(false);
		await expect.poll(() => shown('y')).toBe(false);
	});

	it('scroll: keeps a scrollbar that the pointer is on', async () => {
		await render(ScrollAreaTest, { visibility: 'scroll', hideDelay: 80 });
		await measured();
		byTestId('viewport').scrollTop = 40;
		await expect.poll(() => shown()).toBe(true);
		byTestId('bar-y').dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
		await new Promise((resolve) => setTimeout(resolve, 200));
		expect(shown()).toBe(true);
		byTestId('bar-y').dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
		await expect.poll(() => shown()).toBe(false);
	});

	it('auto: shows while the content overflows', async () => {
		const screen = await render(ScrollAreaTest, { visibility: 'auto' });
		await expect.poll(() => shown()).toBe(true);
		await screen.rerender({ height: 20 });
		await expect.poll(() => shown()).toBe(false);
	});

	it('always: shows without overflow too', async () => {
		await render(ScrollAreaTest, { visibility: 'always', height: 20 });
		await frames();
		expect(shown()).toBe(true);
		expect(byTestId('thumb-y').offsetHeight).toBe(0);
	});
});

describe('ScrollArea in the two directions', () => {
	it('keeps the corner free, and gives its size', async () => {
		const screen = await render(ScrollAreaTest, { orientation: 'both', width: 500 });
		await expect.poll(() => variable('corner-width')).toBe('10px');
		expect(variable('corner-height')).toBe('10px');
		expect(byTestId('corner').offsetWidth).toBe(10);
		expect(byTestId('corner').offsetHeight).toBe(10);
		expect(byTestId('bar-y').offsetHeight).toBe(90);
		expect(byTestId('bar-x').offsetWidth).toBe(190);
		// The thumbs use the length that the corner leaves.
		expect(byTestId('thumb-x').offsetWidth).toBe(76);

		await screen.rerender({ width: 100 });
		await expect.poll(() => variable('corner-height')).toBe('0px');
		expect(byTestId('corner').offsetWidth).toBe(0);
		expect(byTestId('bar-y').offsetHeight).toBe(100);
	});

	it('reports no ResizeObserver loop', async () => {
		const onError = vi.fn();
		window.addEventListener('error', onError);
		try {
			const screen = await render(ScrollAreaTest, { orientation: 'both', width: 100, height: 50 });
			await frames();
			await screen.rerender({ width: 500, height: 500 });
			await frames(4);
			await screen.rerender({ width: 100 });
			await frames(4);
			expect(onError).not.toHaveBeenCalled();
		} finally {
			window.removeEventListener('error', onError);
		}
	});
});

describe('ScrollArea right-to-left', () => {
	it('puts the vertical scrollbar on the left, and starts the horizontal one on the right', async () => {
		await render(ScrollAreaTest, { orientation: 'both', width: 400, dir: 'rtl' });
		await measured();
		const root = byTestId('root').getBoundingClientRect();
		expect(byTestId('bar-y').getBoundingClientRect().left).toBe(root.left);
		expect(byTestId('corner').getBoundingClientRect().left).toBe(root.left);
		expect(byTestId('bar-x').getBoundingClientRect().right).toBe(root.right);
		expect(byTestId('root').hasAttribute('data-overflow-x-start')).toBe(false);
		expect(byTestId('root').hasAttribute('data-overflow-x-end')).toBe(true);
		await expect.poll(() => thumbOffset('x')).toBe(95);

		byTestId('viewport').scrollLeft = -200;
		await expect.poll(() => thumbOffset('x')).toBe(0);
		expect(byTestId('root').hasAttribute('data-overflow-x-start')).toBe(true);
		expect(byTestId('root').hasAttribute('data-overflow-x-end')).toBe(false);
	});

	it.each(['an ancestor', 'the page'])('follows a `dir` that changes on %s', async (where) => {
		await render(ScrollAreaTest, { orientation: 'horizontal', width: 400 });
		await measured();
		const viewport = byTestId('viewport');
		const host = where === 'the page' ? document.documentElement : byTestId('root').parentElement!;
		const change = (dir: 'ltr' | 'rtl') => void (host.dir = dir);
		try {
			await expect.poll(() => thumbOffset('x')).toBe(0);
			change('rtl');
			await expect.poll(() => thumbOffset('x')).toBe(100);
			viewport.scrollLeft = -100;
			await expect.poll(() => thumbOffset('x')).toBe(50);

			change('ltr');
			await expect.poll(() => getComputedStyle(viewport).direction).toBe('ltr');
			viewport.scrollLeft = 50;
			await expect.poll(() => thumbOffset('x')).toBe(25);
		} finally {
			document.documentElement.removeAttribute('dir');
		}
	});

	// Firefox moves the content with the direction, and sends no `scroll` event for it.
	it('tells the edges again after a change of `dir` at the end of the content', async () => {
		await render(ScrollAreaTest, { orientation: 'horizontal', width: 400 });
		await measured();
		const root = byTestId('root');
		const viewport = byTestId('viewport');
		viewport.scrollLeft = 200;
		await expect.poll(() => root.hasAttribute('data-overflow-x-end')).toBe(false);

		root.parentElement!.dir = 'rtl';
		await frames(3);
		const position = Math.abs(viewport.scrollLeft);
		expect(root.hasAttribute('data-overflow-x-start')).toBe(position >= 1);
		expect(root.hasAttribute('data-overflow-x-end')).toBe(200 - position >= 1);
		expect(thumbOffset('x')).toBe(Math.round(100 - position / 2));
	});

	it('puts the vertical scrollbar on the other side after a change of `dir`', async () => {
		await render(ScrollAreaTest);
		await measured();
		byTestId('root').parentElement!.dir = 'rtl';
		await frames();
		const root = byTestId('root').getBoundingClientRect();
		expect(byTestId('bar-y').getBoundingClientRect().left).toBe(root.left);
	});
});
