import { flushSync, tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ReserveLoopTest from './reserve-loop-test.svelte';

const range = () => document.querySelector('[data-test-range]')!.getAttribute('data-test-range');

async function settle() {
	for (let i = 0; i < 4; i++) await tick();
	await new Promise((resolve) => requestAnimationFrame(resolve));
}

describe('the margins that the parts ask for', () => {
	// With 8 px on the right the plot is 602 px wide, and the part asks for 12; with 12 it is
	// 598 px wide, and the part asks for 8. Without a way out, the margin flips at each pass
	// until Svelte stops the updates with effect_update_depth_exceeded.
	it('settle on the larger margin when a measure flips between two values', async () => {
		await render(ReserveLoopTest);
		flushSync();
		await settle();
		expect(range()).toBe('30,628');
	});

	it('settle again after a change of the width', async () => {
		const screen = await render(ReserveLoopTest, { width: 700 });
		await settle();
		// 662 px wide: the part asks for 12, and the plot stays wide.
		expect(range()).toBe('30,688');
		await screen.rerender({ width: 640 });
		flushSync();
		await settle();
		expect(range()).toBe('30,628');
	});
});
