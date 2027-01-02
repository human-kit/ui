import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ReasoningTest from '../root/reasoning-test.svelte';

function byTestId<T extends HTMLElement = HTMLElement>(id: string): T | null {
	return document.querySelector<T>(`[data-testid="${id}"]`);
}

describe('Reasoning.StepRetry', () => {
	it('is in the page only for a step with the error status', async () => {
		await render(ReasoningTest, {
			defaultOpen: true,
			steps: [
				{ id: 'a', status: 'done', label: 'Search' },
				{ id: 'b', status: 'error', label: 'Fetch' }
			]
		});
		expect(byTestId('step-retry-a')).toBeNull();
		const retry = byTestId('step-retry-b')!;
		expect(retry.tagName).toBe('BUTTON');
		expect(retry.getAttribute('data-reasoning-step-retry')).toBe('true');
		expect(retry.getAttribute('data-status')).toBe('error');
	});

	it('calls onRetry of its step, and keeps the focus when it goes', async () => {
		const onRetry = vi.fn();
		const screen = await render(ReasoningTest, {
			defaultOpen: true,
			onRetry,
			steps: [
				{ id: 'a', status: 'done', label: 'Search' },
				{ id: 'b', status: 'error', label: 'Fetch', detail: 'Timeout' }
			]
		});
		const retry = byTestId<HTMLButtonElement>('step-retry-b')!;
		retry.focus();
		await userEvent.keyboard('{Enter}');
		expect(onRetry).toHaveBeenCalledWith('b');
		expect(onRetry).toHaveBeenCalledTimes(1);

		await screen.rerender({
			steps: [
				{ id: 'a', status: 'done', label: 'Search' },
				{ id: 'b', status: 'running', label: 'Fetch', detail: 'Timeout' }
			]
		});
		expect(byTestId('step-retry-b')).toBeNull();
		expect(document.activeElement).toBe(byTestId('step-trigger-b'));
	});

	it('gives the focus to the content when the step has no trigger', async () => {
		const screen = await render(ReasoningTest, {
			defaultOpen: true,
			steps: [{ id: 'a', status: 'error', label: 'Fetch' }]
		});
		byTestId<HTMLButtonElement>('step-retry-a')!.focus();
		await screen.rerender({ steps: [{ id: 'a', status: 'running', label: 'Fetch' }] });
		expect(document.activeElement).toBe(byTestId('content'));
	});
});
