import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ReasoningTest from '../root/reasoning-test.svelte';

function byTestId<T extends HTMLElement = HTMLElement>(id: string): T | null {
	return document.querySelector<T>(`[data-testid="${id}"]`);
}

describe('Reasoning.Trigger', () => {
	it('is a disclosure button with the shimmer of the run in it', async () => {
		const screen = await render(ReasoningTest, { streaming: true });
		const trigger = byTestId<HTMLButtonElement>('trigger')!;
		expect(trigger.getAttribute('type')).toBe('button');
		expect(trigger.getAttribute('data-reasoning-trigger')).toBe('true');
		expect(trigger.getAttribute('aria-expanded')).toBe('false');
		const text = byTestId('status-text')!;
		expect(text.textContent).toBe('Thinking');
		expect(text.getAttribute('data-active')).toBe('true');
		expect(trigger.parentElement?.getAttribute('style')).toContain('--shimmer-duration: 2000ms');

		await screen.rerender({ streaming: false });
		expect(text.textContent).toBe('Thought for');
		expect(text.hasAttribute('data-active')).toBe(false);
	});
});
