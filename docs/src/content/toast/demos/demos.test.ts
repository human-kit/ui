import type { Component } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import '../../../app.css';

// All the demos of the page, together, as the reader has them.
const pages = import.meta.glob<{ default: Component }>('../index.md', { eager: true });
const Page = pages['../index.md'].default;

const toasts = () => [...document.querySelectorAll<HTMLElement>('.toast:not([data-ending])')];
const press = (name: string) =>
	[...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === name)!.click();
const box = (e: Element) => e.getBoundingClientRect();

describe('Toast demos', () => {
	it('have one region for all of their toasts', async () => {
		await render(Page);
		press('Add a toast');
		press('Delete the message');
		press('Upload');

		await expect.poll(() => toasts().length).toBe(3);
		expect(document.querySelectorAll('[role="region"].toast-viewport')).toHaveLength(1);
		// One stack: each toast has a place of its own.
		await expect
			.poll(() => toasts().map((e) => getComputedStyle(e).getPropertyValue('--toast-index').trim()))
			.toEqual(['0', '1', '2']);
	});

	it('undo the delete from the toast', async () => {
		await render(Page);
		press('Delete the message');
		await expect.poll(() => toasts().length).toBe(1);
		press('Undo');
		await expect.element(page.getByRole('button', { name: 'Delete the message' })).toBeEnabled();
		await expect.poll(() => toasts().length).toBe(0);
	});

	it('put a toast with an anchor above its button, and out of the stack', async () => {
		await render(Page);
		const button = page.getByRole('button', { name: 'Copy link' });
		button.element().scrollIntoView({ block: 'center' });
		press('Add a toast');
		press('Copy link');
		await expect.poll(() => document.querySelector('.anchored-toast')).toBeTruthy();
		await expect
			.poll(() => {
				const gap =
					box(button.element()).top - box(document.querySelector('.anchored-toast')!).bottom;
				return gap > 0 && gap < 20;
			})
			.toBe(true);
		expect(toasts()).toHaveLength(1);
	});
});
