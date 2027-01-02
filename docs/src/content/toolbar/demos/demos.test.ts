import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import Disabled from './disabled.svelte';
import Hero from './hero.svelte';
import Vertical from './vertical.svelte';
import '../../../app.css';

// Each control of the demos does something that the reader sees.

describe('Toolbar demos', () => {
	it('hero: formats the text, and Undo and Redo go through the steps', async () => {
		const screen = await render(Hero);
		const text = () => getComputedStyle(screen.getByText('One tab stop').element());
		const font = text().fontFamily;

		await screen.getByRole('button', { name: 'Italic' }).click();
		expect(text().fontStyle).toBe('italic');
		await screen.getByRole('combobox', { name: 'Font' }).click();
		await screen.getByRole('option', { name: 'Mono' }).click();
		await expect.poll(() => text().fontFamily).not.toBe(font);

		await screen.getByRole('button', { name: 'Undo' }).click();
		await expect.poll(() => text().fontFamily).toBe(font);
		await screen.getByRole('button', { name: 'Undo' }).click();
		expect(text().fontStyle).toBe('normal');
		await expect
			.element(screen.getByRole('button', { name: 'Undo' }))
			.toHaveAttribute('aria-disabled', 'true');
		await screen.getByRole('button', { name: 'Redo' }).click();
		expect(text().fontStyle).toBe('italic');
	});

	it('hero: stays on one line on a phone', async () => {
		await page.viewport(390, 844);
		const { container } = await render(Hero);
		// The box of a demo on the page.
		container.style.width = '284px';
		const toolbar = container.querySelector<HTMLElement>('[role=toolbar]')!;
		const tops = [...toolbar.querySelectorAll('button')].map((button) => {
			const { top, height } = button.getBoundingClientRect();
			return Math.round(top + height / 2);
		});
		expect(new Set(tops).size).toBe(1);
		expect(toolbar.getBoundingClientRect().width).toBeLessThanOrEqual(284);
	});

	it('disabled: the switch moves and enables the group', async () => {
		const screen = await render(Disabled);
		const thumb = screen.container.querySelector('[data-switch-thumb]')!;
		const start = thumb.getBoundingClientRect().left;
		await screen.getByRole('switch').click();
		await expect.poll(() => thumb.getBoundingClientRect().left - start).toBeGreaterThan(10);
		await screen.getByRole('button', { name: 'Archive' }).click();
		await expect.element(screen.getByText('Inbox 2, archive 1, trash 0')).toBeVisible();
	});

	it('vertical: draws the shape and deletes it', async () => {
		const screen = await render(Vertical);
		const shapes = () => screen.container.querySelectorAll('svg.size-20').length;
		await screen.getByRole('button', { name: 'Circle' }).click();
		expect(shapes()).toBe(1);
		await screen.getByRole('button', { name: 'Delete the shape' }).click();
		expect(shapes()).toBe(0);
	});
});
