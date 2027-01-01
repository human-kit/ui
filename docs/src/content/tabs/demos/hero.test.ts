import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import Hero from './hero.svelte';
import '../../../app.css';

const indicator = () => document.querySelector<HTMLElement>('[data-tabs-indicator]')!;
const selected = () => document.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')!;
const motion = () => getComputedStyle(indicator()).transitionProperty;
const distance = () =>
	Math.max(
		...(['left', 'top', 'right', 'bottom'] as const).map((side) =>
			Math.abs(indicator().getBoundingClientRect()[side] - selected().getBoundingClientRect()[side])
		)
	);

describe('Tabs demo', () => {
	it('moves the indicator for a pointer, and puts it there at once for a key', async () => {
		const screen = await render(Hero);
		await expect.poll(distance).toBeLessThan(0.5);

		let runs = 0;
		indicator().addEventListener('transitionrun', () => (runs += 1));

		await userEvent.click(screen.getByRole('tab', { name: 'Settings' }));
		await expect.poll(distance).toBeLessThan(0.5);
		expect(runs).toBeGreaterThan(0);
		expect(motion()).not.toBe('none');

		selected().focus();
		runs = 0;
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(() => selected().textContent?.trim()).toBe('Activity');
		await expect.poll(distance).toBeLessThan(0.5);
		expect(runs).toBe(0);
		// The key also shows the ring of the focus.
		expect(getComputedStyle(selected()).outlineStyle).toBe('solid');

		await userEvent.click(screen.getByRole('tab', { name: 'Overview' }));
		await expect.poll(distance).toBeLessThan(0.5);
		expect(runs).toBeGreaterThan(0);
	});
});
