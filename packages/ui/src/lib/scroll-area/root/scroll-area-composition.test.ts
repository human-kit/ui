import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import { byTestId, frames, measured, thumbOffset } from '../../test-utils/scroll-area.js';
import ExternalTest from './scroll-area-external-test.svelte';
import NestedTest from './scroll-area-nested-test.svelte';
import ReversedTest from './scroll-area-reversed-test.svelte';
import OverlaysTest from './scroll-area-overlays-test.svelte';
import ViewportPropTest from './scroll-area-viewport-prop-test.svelte';

beforeEach(async () => {
	await userEvent.hover(document.documentElement, { position: { x: 400, y: 880 } });
});

function wheel(target: Element, deltaY: number) {
	const event = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY });
	target.dispatchEvent(event);
	return event;
}

describe('ScrollArea with the scroller of another component', () => {
	it('follows a virtualized list, and hides its native scrollbar', async () => {
		await render(ViewportPropTest);
		await measured();
		const list = byTestId('viewport');
		expect(list.getAttribute('role')).toBe('listbox');
		expect(getComputedStyle(list).scrollbarWidth).toBe('none');
		expect(list.querySelectorAll('[role="option"]').length).toBeLessThan(60);
		expect(byTestId('thumb-y').offsetHeight).toBe(24);
		// The list keeps its own tab stop.
		expect(list.tabIndex).toBe(0);

		list.scrollTop = list.scrollHeight;
		await expect.poll(() => thumbOffset()).toBe(176);
		await expect.poll(() => byTestId('root').hasAttribute('data-overflow-y-end')).toBe(false);
		await expect.poll(() => list.textContent).toContain('Row 999');
		expect(await axeViolations()).toBe('');
	});

	it('follows the keyboard of the list, and a new number of rows', async () => {
		const screen = await render(ViewportPropTest, { count: 20 });
		await measured();
		await expect.poll(() => byTestId('thumb-y').offsetHeight).toBe(100);
		byTestId('viewport').focus();
		await userEvent.keyboard('{End}');
		await expect.poll(() => thumbOffset()).toBe(100);
		await screen.rerender({ count: 40 });
		await expect.poll(() => byTestId('thumb-y').offsetHeight).toBe(50);
		await screen.rerender({ count: 5 });
		await expect.poll(() => byTestId('root').hasAttribute('data-has-overflow-y')).toBe(false);
	});

	it('gives the native scrollbar back when the viewport goes', async () => {
		const screen = await render(ViewportPropTest);
		await measured();
		await screen.rerender({ attached: false });
		expect(byTestId('viewport').hasAttribute('data-scroll-area-viewport')).toBe(false);
		// The Firefox of the tests has no native scrollbars: each element says `none`.
		expect(getComputedStyle(byTestId('viewport')).scrollbarWidth).toBe(
			getComputedStyle(document.body).scrollbarWidth
		);
		await screen.rerender({ attached: true });
		await expect.poll(() => byTestId('thumb-y').getAnimations().length).toBe(1);
	});
});

describe('ScrollArea with a plain scroller of the consumer', () => {
	const tabindex = () => byTestId('viewport').getAttribute('tabindex');

	it('makes it a tab stop while the content overflows, as ScrollArea.Viewport is', async () => {
		const screen = await render(ExternalTest);
		await measured();
		expect(tabindex()).toBe('0');
		expect(await axeViolations()).toBe('');
		await screen.rerender({ height: 50 });
		await expect.poll(tabindex).toBe(null);
		await screen.rerender({ height: 400 });
		await expect.poll(tabindex).toBe('0');
		await screen.rerender({ attached: false });
		expect(tabindex()).toBe(null);
	});

	it.each([
		{ role: 'listbox', expected: null },
		{ tabindex: -1, expected: '-1' },
		{ control: true, expected: null }
	])('leaves the keyboard of a component as it is: %o', async ({ expected, ...props }) => {
		const screen = await render(ExternalTest, props);
		await measured();
		await frames();
		expect(tabindex()).toBe(expected);
		await screen.rerender({ attached: false });
		expect(tabindex()).toBe(expected);
	});

	it('keeps the thumb in the track when another part makes the root shorter', async () => {
		const screen = await render(ExternalTest, { footer: true });
		await measured();
		byTestId('viewport').scrollTop = 300;
		// The thumb is a quarter of the track, and it is at the end.
		const place = () => [byTestId('bar-y').offsetHeight, Math.round(thumbOffset())];
		await expect.poll(place).toEqual([140, 105]);
		await screen.rerender({ footer: false });
		await expect.poll(place).toEqual([100, 75]);
	});

	it('gives the edges with hidden content to bind:context', async () => {
		await render(ExternalTest);
		const text = () => byTestId('context').textContent?.trim().replace(/\s+/g, ' ');
		await expect.poll(text).toBe('true false true false');
		byTestId('viewport').scrollTop = 50;
		await expect.poll(text).toBe('true true true false');
		byTestId('viewport').scrollTop = 300;
		await expect.poll(text).toBe('true true false false');
	});
});

describe('ScrollArea with a scroller that starts at its end', () => {
	it('shows the thumb at the end, and follows the scroll', async () => {
		await render(ReversedTest);
		await measured();
		const viewport = byTestId('viewport');
		const root = byTestId('root');
		expect(viewport.scrollTop).toBe(0);
		await expect.poll(() => thumbOffset()).toBe(150);
		expect(root.hasAttribute('data-overflow-y-end')).toBe(false);
		expect(root.getAttribute('data-overflow-y-start')).toBe('true');
		viewport.scrollTop = -300;
		await expect.poll(() => thumbOffset()).toBe(75);
		viewport.scrollTop = -600;
		await expect.poll(() => thumbOffset()).toBe(0);
		expect(root.hasAttribute('data-overflow-y-start')).toBe(false);
	});

	it('scrolls with a press on the track', async () => {
		await render(ReversedTest);
		await measured();
		const bar = byTestId('bar-y');
		const { left, top } = bar.getBoundingClientRect();
		bar.dispatchEvent(
			new PointerEvent('pointerdown', {
				bubbles: true,
				button: 0,
				shiftKey: true,
				clientX: left + 5,
				clientY: top + 100
			})
		);
		await expect.poll(() => Math.round(byTestId('viewport').scrollTop)).toBe(-300);
		bar.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
	});
});

describe('ScrollArea in a ScrollArea', () => {
	it('keeps the state of each area apart', async () => {
		await render(NestedTest);
		const outer = byTestId('outer');
		const inner = byTestId('inner');
		await expect.poll(() => inner.getAttribute('data-has-overflow-y')).toBe('true');
		byTestId('inner-viewport').scrollTop = 50;
		await expect.poll(() => inner.getAttribute('data-overflow-y-start')).toBe('true');
		expect(outer.hasAttribute('data-overflow-y-start')).toBe(false);
		expect(outer.style.getPropertyValue('--scroll-area-overflow-y-start')).toBe('0px');

		byTestId('outer-viewport').scrollTop = 40;
		await expect.poll(() => outer.getAttribute('data-overflow-y-start')).toBe('true');
		expect(
			getComputedStyle(byTestId('inner-viewport')).getPropertyValue(
				'--scroll-area-overflow-y-start'
			)
		).toBe('50px');
	});

	it('does not give the edges of the outer area to an inner one that fits', async () => {
		await render(NestedTest, { innerHeight: 20 });
		await expect.poll(() => byTestId('outer').hasAttribute('data-has-overflow-y')).toBe(true);
		expect(byTestId('inner').hasAttribute('data-overflow-y-end')).toBe(false);
		expect(
			getComputedStyle(byTestId('inner-viewport')).getPropertyValue('--scroll-area-overflow-y-end')
		).toBe('0px');
	});
});

describe('ScrollArea in an overlay', () => {
	it('works in a dialog, which locks the scroll of the page', async () => {
		await render(OverlaysTest);
		await measured();
		expect(wheel(byTestId('viewport'), 20).defaultPrevented).toBe(false);
		// WebKit also scrolls for the wheel event of a script.
		const top = byTestId('viewport').scrollTop;
		wheel(byTestId('bar-y'), 50);
		expect(Math.abs(byTestId('viewport').scrollTop - top - 50)).toBeLessThan(1);
		await userEvent.hover(byTestId('viewport'));
		await userEvent.click(byTestId('bar-y'), { position: { x: 5, y: 97 } });
		await expect.poll(() => byTestId('viewport').scrollTop).toBeGreaterThan(130);
		expect(byTestId('dialog')).not.toBeNull();
	});

	it('works in a select, which stays open and keeps the focus', async () => {
		await render(OverlaysTest);
		await measured();
		await userEvent.click(byTestId('trigger'));
		await expect
			.poll(() => byTestId('select-root')?.hasAttribute('data-has-overflow-y'))
			.toBe(true);
		await frames();
		// The focus follows the pointer over the options.
		await userEvent.hover(byTestId('select-viewport'));
		const focused = document.activeElement;
		expect(focused?.getAttribute('role')).toBe('option');
		await userEvent.click(byTestId('select-bar'), { position: { x: 5, y: 110 } });
		await expect.poll(() => byTestId('select-viewport').scrollTop).toBeGreaterThan(40);
		expect(document.activeElement).toBe(focused);
		wheel(byTestId('select-bar'), 60);
		expect(byTestId('popover')).not.toBeNull();
	});
});
