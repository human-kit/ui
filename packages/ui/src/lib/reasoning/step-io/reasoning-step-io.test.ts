import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ReasoningTest from '../root/reasoning-test.svelte';

function byTestId<T extends HTMLElement = HTMLElement>(id: string): T | null {
	return document.querySelector<T>(`[data-testid="${id}"]`);
}

describe('Reasoning.StepInput and Reasoning.StepOutput', () => {
	it('are closed at the start, and open with their own trigger', async () => {
		await render(ReasoningTest, {
			defaultOpen: true,
			steps: [
				{ id: 'a', kind: 'tool', label: 'Call', input: '{"city":"Lima"}', output: '18 degrees' }
			]
		});
		await userEvent.click(byTestId('step-trigger-a')!);

		const input = byTestId('input-a')!;
		const output = byTestId('output-a')!;
		expect(input.getAttribute('data-reasoning-step-input')).toBe('true');
		expect(input.hasAttribute('data-reasoning-step-output')).toBe(false);
		expect(output.getAttribute('data-reasoning-step-output')).toBe('true');

		const inputTrigger = byTestId<HTMLButtonElement>('input-trigger-a')!;
		const outputTrigger = byTestId<HTMLButtonElement>('output-trigger-a')!;
		expect(inputTrigger.getAttribute('aria-expanded')).toBe('false');
		expect(outputTrigger.getAttribute('aria-expanded')).toBe('false');
		expect(byTestId('input-content-a')?.hidden).toBe(true);
		expect(byTestId('output-content-a')?.hidden).toBe(true);

		await userEvent.click(inputTrigger);
		expect(inputTrigger.getAttribute('aria-expanded')).toBe('true');
		expect(inputTrigger.getAttribute('aria-controls')).toBe(byTestId('input-content-a')?.id);
		await expect.poll(() => byTestId('input-content-a')?.textContent).toContain('Lima');
		expect(outputTrigger.getAttribute('aria-expanded')).toBe('false');
		// The step stays open.
		expect(byTestId('step-trigger-a')?.getAttribute('aria-expanded')).toBe('true');
	});
});
