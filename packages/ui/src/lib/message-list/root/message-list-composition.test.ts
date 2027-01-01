import { render } from 'vitest-browser-svelte';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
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
});
