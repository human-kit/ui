import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ReasoningTest from '../root/reasoning-test.svelte';

function byTestId<T extends HTMLElement = HTMLElement>(id: string): T | null {
	return document.querySelector<T>(`[data-testid="${id}"]`);
}

describe('Reasoning.StepTrigger', () => {
	it('opens and closes the detail of its step with a click, Enter and Space', async () => {
		render(ReasoningTest, {
			defaultOpen: true,
			steps: [{ id: 'a', kind: 'search', label: 'Search', detail: 'Three results' }]
		});
		const trigger = byTestId<HTMLButtonElement>('step-trigger-a')!;
		const content = byTestId('step-content-a')!;
		expect(trigger.getAttribute('data-reasoning-step-trigger')).toBe('true');
		expect(trigger.getAttribute('aria-expanded')).toBe('false');
		expect(trigger.getAttribute('aria-controls')).toBe(content.id);
		expect(content.hidden).toBe(true);

		await userEvent.click(trigger);
		expect(trigger.getAttribute('aria-expanded')).toBe('true');
		expect(byTestId('step-a')?.getAttribute('data-open')).toBe('true');
		await expect.poll(() => content.textContent).toContain('Three results');

		await userEvent.keyboard('{Enter}');
		expect(trigger.getAttribute('aria-expanded')).toBe('false');
		await userEvent.keyboard(' ');
		expect(trigger.getAttribute('aria-expanded')).toBe('true');
		expect(document.activeElement).toBe(trigger);
		// The reasoning stays open: the step has its own state.
		expect(byTestId('trigger')?.getAttribute('aria-expanded')).toBe('true');
	});
});
