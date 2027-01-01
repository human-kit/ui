import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { byTestId, frames, measured, thumbOffset } from '../../test-utils/scroll-area.js';
import ScrollAreaTest from '../root/scroll-area-test.svelte';

afterEach(() => vi.unstubAllGlobals());

describe('ScrollArea.Thumb', () => {
	it('has the length of the visible part of the content, and fills the other side', async () => {
		await render(ScrollAreaTest, { height: 200 });
		await measured();
		const thumb = byTestId('thumb-y');
		expect(thumb.offsetHeight).toBe(50);
		expect(thumb.offsetWidth).toBe(10);
		expect(thumb.getAttribute('data-orientation')).toBe('vertical');
	});

	it('is never shorter than minThumbSize, and reaches the end of the track', async () => {
		await render(ScrollAreaTest, { height: 100_000 });
		await measured();
		expect(byTestId('thumb-y').offsetHeight).toBe(24);
		byTestId('viewport').scrollTop = 100_000;
		await expect.poll(() => thumbOffset()).toBe(76);
	});

	it('takes another minimum', async () => {
		await render(ScrollAreaTest, { height: 100_000, barProps: { minThumbSize: 40 } });
		await measured();
		expect(byTestId('thumb-y').offsetHeight).toBe(40);
	});

	it('stays in the padding of the track', async () => {
		await render(ScrollAreaTest, { height: 200, barStyle: 'padding: 2px; box-sizing: border-box' });
		await measured();
		expect(byTestId('thumb-y').offsetHeight).toBe(48);
		expect(thumbOffset()).toBe(2);
		byTestId('viewport').scrollTop = 100;
		await expect.poll(() => thumbOffset()).toBe(50);
	});

	it('follows the scroll in a browser without scroll timelines', async () => {
		vi.stubGlobal('ScrollTimeline', undefined);
		await render(ScrollAreaTest, { height: 200 });
		await measured();
		const [animation] = byTestId('thumb-y').getAnimations();
		expect(animation.playState).toBe('paused');
		expect(thumbOffset()).toBe(0);
		byTestId('viewport').scrollTop = 50;
		await expect.poll(() => thumbOffset()).toBe(25);
		byTestId('viewport').scrollTop = 100;
		await expect.poll(() => thumbOffset()).toBe(50);
	});

	it('keeps its place when the content grows', async () => {
		const screen = await render(ScrollAreaTest, { height: 200 });
		await measured();
		byTestId('viewport').scrollTop = 100;
		await expect.poll(() => thumbOffset()).toBe(50);
		await screen.rerender({ height: 400 });
		await expect.poll(() => thumbOffset()).toBe(25);
		await frames();
		expect(byTestId('thumb-y').getAnimations()).toHaveLength(1);
	});
});
