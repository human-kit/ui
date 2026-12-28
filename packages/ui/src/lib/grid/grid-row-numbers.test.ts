import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Numbers from './grid-row-numbers-test.svelte';

const width = () =>
	document.querySelector('[data-grid-body] [data-column="#"]')!.getBoundingClientRect().width;

describe('Grid row numbers', () => {
	it('is wide enough for the number of the last row, also after the items change', async () => {
		const screen = render(Numbers, { count: 10 });
		await expect.poll(width).toBe(64);
		await screen.rerender({ count: 100_000 });
		await expect.poll(width).toBeGreaterThanOrEqual(80);
		await screen.rerender({ count: 10 });
		await expect.poll(width).toBe(64);
	});

	it('stays at the side, or scrolls with the others with `pin: false`', async () => {
		const pinned = () =>
			document.querySelector('[data-grid-body] [data-column="#"]')!.getAttribute('data-pinned');
		const screen = render(Numbers, { count: 3 });
		await expect.poll(pinned).toBe('left');
		await screen.rerender({ count: 3, pin: false });
		await expect.poll(pinned).toBe(null);
	});
});
