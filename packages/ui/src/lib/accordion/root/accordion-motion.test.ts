import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AccordionTest from './accordion-test.svelte';
import { expectSettledClosed, expectSettledOpen } from '../../test-utils/collapse-open.js';
import {
	installHeightTransition,
	nextFrame,
	sampleFrames
} from '../../test-utils/motion-frames.js';

const DURATION = 300;

function element(testId: string) {
	return document.querySelector<HTMLElement>(`[data-testid="${testId}"]`)!;
}

/**
 * Mounts an accordion of one open item with a height transition, moves the open item from
 * `overview` to `billing`, and returns the height of the accordion before, on each frame of the
 * change, and after.
 */
async function switchRows(heights: [number, number]) {
	const removeStyles = installHeightTransition('accordion', DURATION, 'ease-out', {
		'[data-testid="panel-overview"]': heights[0],
		'[data-testid="panel-billing"]': heights[1]
	});
	try {
		await render(AccordionTest, { defaultValue: ['overview'], selectionMode: 'single' });
		const root = element('accordion-root');
		const overview = element('panel-overview');
		const billing = element('panel-billing');
		await expectSettledOpen(overview);
		expect(overview.getBoundingClientRect().height).toBe(heights[0]);
		// The observer gives the panel its size a frame after the content has its height. Until
		// then the height of the panel is `auto`, which does not animate.
		await expect
			.poll(() => overview.style.getPropertyValue('--accordion-panel-height'))
			.toBe(`${heights[0]}px`);

		const total = () => root.getBoundingClientRect().height;
		await nextFrame();
		const start = total();
		element('trigger-billing').click();
		const samples = await sampleFrames(DURATION + 150, total);

		await expectSettledOpen(billing);
		await expectSettledClosed(overview);
		await expect.poll(() => billing.getBoundingClientRect().height).toBe(heights[1]);
		return { start, samples, end: total() };
	} finally {
		removeStyles();
	}
}

describe('Accordion: the height of the list while the open item changes', () => {
	// The panel that closes and the panel that opens start in the same frame. With the same
	// duration and easing, one loses what the other gains: the rows below do not move.
	it('stays constant when the two panels have the same height', async () => {
		const { start, samples, end } = await switchRows([120, 120]);
		expect(end).toBe(start);
		expect(samples.length).toBeGreaterThan(5);
		expect(Math.min(...samples), JSON.stringify(samples)).toBeGreaterThanOrEqual(start - 1);
		expect(Math.max(...samples), JSON.stringify(samples)).toBeLessThanOrEqual(start + 1);
	});

	it('stays constant with no motion', async () => {
		await render(AccordionTest, { defaultValue: ['overview'], selectionMode: 'single' });
		const root = element('accordion-root');
		await expectSettledOpen(element('panel-overview'));
		await nextFrame();
		const start = root.getBoundingClientRect().height;
		element('trigger-billing').click();
		const samples = await sampleFrames(100, () => root.getBoundingClientRect().height);
		await expectSettledClosed(element('panel-overview'));
		expect(Math.max(...samples), JSON.stringify(samples)).toBeLessThanOrEqual(start + 1);
		expect(Math.min(...samples), JSON.stringify(samples)).toBeGreaterThanOrEqual(start - 1);
	});

	it('never goes below the smaller of its start and end height', async () => {
		for (const heights of [
			[120, 60],
			[60, 120]
		] satisfies [number, number][]) {
			const { start, samples, end } = await switchRows(heights);
			expect(Math.abs(end - start)).toBe(60);
			expect(Math.min(...samples), JSON.stringify(samples)).toBeGreaterThanOrEqual(
				Math.min(start, end) - 1
			);
			expect(Math.max(...samples), JSON.stringify(samples)).toBeLessThanOrEqual(
				Math.max(start, end) + 1
			);
			document.body.replaceChildren();
		}
	});
});
