import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ShimmerTest from '../root/shimmer-test.svelte';

function byTestId<T extends HTMLElement = HTMLElement>(id: string): T | null {
	return document.querySelector<T>(`[data-testid="${id}"]`);
}

describe('Shimmer.Text', () => {
	it('copies its text to data-text, and follows a change', async () => {
		const screen = await render(ShimmerTest, { text: 'Thinking' });
		const text = byTestId('text');
		expect(text?.tagName).toBe('SPAN');
		expect(text?.getAttribute('data-shimmer-text')).toBe('true');
		expect(text?.getAttribute('class')).toBe('text');
		await expect.poll(() => text?.getAttribute('data-text')).toBe('Thinking');

		await screen.rerender({ text: 'Thought' });
		await expect.poll(() => text?.getAttribute('data-text')).toBe('Thought');
		expect(text?.textContent).toBe('Thought');
	});
});
