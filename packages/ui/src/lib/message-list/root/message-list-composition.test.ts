import { render } from 'vitest-browser-svelte';
import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import MessageListReasoningTest from './message-list-reasoning-test.svelte';

const top = (id: string) =>
	document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect().top;
const later = (time: number) => new Promise((resolve) => setTimeout(resolve, time));

describe('MessageList with Reasoning', () => {
	it('keeps the trigger in place when the user opens the reasoning at the end', async () => {
		await render(MessageListReasoningTest);
		await later(100);
		const viewport = document.querySelector<HTMLElement>('[data-testid="viewport"]')!;
		const before = top('trigger-29');
		await page.getByTestId('trigger-29').click();
		await later(700);
		await expect.element(page.getByText('Reasoning 29')).toBeVisible();
		expect(top('trigger-29')).toBeCloseTo(before, 0);
		// The end is out of view now.
		expect(viewport.hasAttribute('data-at-bottom')).toBe(false);
		await page.getByTestId('trigger-29').click();
		await later(700);
		expect(viewport.hasAttribute('data-at-bottom')).toBe(true);
	});

	it('lets the keys scroll an open reasoning, and then go to the next message', async () => {
		await render(MessageListReasoningTest, { contentStyle: 'max-height: 100px; overflow: auto' });
		await later(100);
		await page.getByTestId('trigger-28').click();
		const content = document.querySelector<HTMLElement>('[data-testid="content-28"]')!;
		content.focus();
		await userEvent.keyboard('{PageDown}');
		await expect.poll(() => content.scrollTop).toBeGreaterThan(50);
		await userEvent.keyboard('{End}');
		await expect.poll(() => content.scrollTop).toBe(150);
		await userEvent.keyboard('{Home}');
		await expect.poll(() => content.scrollTop).toBe(0);
		expect(document.activeElement).toBe(content);
		content.scrollTop = 150;
		await userEvent.keyboard('{PageDown}');
		await expect.poll(() => document.activeElement?.getAttribute('aria-posinset')).toBe('30');
	});
});
