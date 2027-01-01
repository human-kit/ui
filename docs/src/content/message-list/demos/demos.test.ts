import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import Hero from './hero.svelte';
import History from './history.svelte';
import '../../../app.css';

describe('MessageList demos', () => {
	it('hero: shows the whole conversation on a phone, and sends with the button', async () => {
		await page.viewport(390, 844);
		const screen = await render(Hero);
		// The box of a demo on the page.
		screen.container.style.width = '284px';
		const list = screen.getByRole('feed').element() as HTMLElement;
		await expect.poll(() => list.scrollHeight - list.clientHeight).toBeLessThanOrEqual(0);

		await screen.getByRole('textbox', { name: 'Message' }).click();
		await userEvent.keyboard('Hello');
		await screen.getByRole('button', { name: 'Send' }).click();
		await expect.element(screen.getByText('Hello')).toBeVisible();
		await expect.element(screen.getByRole('textbox', { name: 'Message' })).toMatchTextContent('');
	});

	it('history: shows the day only while the user reads older messages', async () => {
		const screen = await render(History);
		const list = screen.getByRole('feed').element() as HTMLElement;
		const pill = () => screen.container.querySelector('[aria-hidden="true"].absolute');
		await expect.poll(() => list.scrollHeight - list.clientHeight).toBeGreaterThan(500);
		expect(pill()).toBeNull();
		for (let step = 1; step < 9 && !pill(); step++) {
			list.scrollTop = -120 * step;
			await new Promise((resolve) => setTimeout(resolve, 60));
		}
		expect(pill()).not.toBeNull();
	});
});
