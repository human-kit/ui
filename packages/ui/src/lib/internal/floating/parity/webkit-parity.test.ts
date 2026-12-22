// The code paths for WebKit, in the browser of the test run. WebKit gives the rects of a
// zoomed page against the layout viewport, thus the two actions add the offset of the visual
// viewport. The test makes the two actions see a WebKit browser with a zoomed visual viewport.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { PLACEMENTS, random } from './harness.js';
import { counter, expectParity, sampled, VIEWPORT, type Case } from './scenes.js';

describe('floating position parity, as WebKit with a zoomed visual viewport', () => {
	beforeAll(async () => {
		await page.viewport(VIEWPORT.width, VIEWPORT.height);
		// Each action asks one time, before its first position, and keeps the answer.
		const supports = CSS.supports.bind(CSS);
		vi.spyOn(CSS, 'supports').mockImplementation(((property: string, value?: string) =>
			property === '-webkit-backdrop-filter'
				? true
				: value === undefined
					? supports(property)
					: supports(property, value)) as typeof CSS.supports);
		const viewport = new EventTarget();
		Object.assign(viewport, {
			offsetLeft: 37.5,
			offsetTop: 112.25,
			width: 640,
			height: 480,
			pageLeft: 37.5,
			pageTop: 112.25,
			scale: 1.6
		});
		vi.stubGlobal('visualViewport', viewport);
	});

	afterAll(async () => {
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
		await page.viewport(414, 896);
	});

	it('gives the same result in each kind of scene', async () => {
		const rng = random(2311);
		const list: Case[] = [];
		for (const placement of PLACEMENTS)
			for (const scene of [
				'plain',
				'scrolled page',
				'scroll container',
				'nested clipping ancestors',
				'scaled ancestor',
				'containing block',
				'boundary',
				'rtl',
				'virtual point',
				'absolute panel',
				'modal dialog',
				'locked body'
			])
				for (let repeat = 0; repeat < 5; repeat++) list.push(sampled(scene, rng, placement));
		await expectParity(list);
		expect(counter.cases).toBe(list.length);
	});
});
