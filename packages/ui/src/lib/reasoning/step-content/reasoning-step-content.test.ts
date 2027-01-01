import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ReasoningTest from '../root/reasoning-test.svelte';

function byTestId<T extends HTMLElement = HTMLElement>(id: string): T | null {
	return document.querySelector<T>(`[data-testid="${id}"]`);
}

describe('Reasoning.StepContent', () => {
	it('is closed at the start, hidden and inert, without its detail in the DOM', async () => {
		await render(ReasoningTest, {
			defaultOpen: true,
			steps: [{ id: 'a', label: 'Search', detail: 'Three results' }]
		});
		const content = byTestId('step-content-a')!;
		expect(content.getAttribute('data-reasoning-step-content')).toBe('true');
		expect(content.hidden).toBe(true);
		expect(content.inert).toBe(true);
		expect(content.textContent).not.toContain('Three results');
	});
});
