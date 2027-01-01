import { tick } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ReasoningTest from '../root/reasoning-test.svelte';

function byTestId<T extends HTMLElement = HTMLElement>(id: string): T | null {
	return document.querySelector<T>(`[data-testid="${id}"]`);
}

/** A `prefers-reduced-motion` query that the test controls. */
function mockReducedMotion(matches: boolean) {
	const query = {
		matches,
		media: '(prefers-reduced-motion: reduce)',
		addEventListener: () => {},
		removeEventListener: () => {}
	};
	return vi
		.spyOn(window, 'matchMedia')
		.mockImplementation(() => query as unknown as MediaQueryList);
}

afterEach(() => {
	vi.restoreAllMocks();
	vi.useRealTimers();
});

describe('Reasoning.StepLabel', () => {
	it('shows the label, and shimmers only while the step runs', async () => {
		const screen = await render(ReasoningTest, {
			defaultOpen: true,
			steps: [{ id: 'a', status: 'running', label: 'Searching' }]
		});
		const label = byTestId('step-label-a')!;
		expect(label.textContent).toBe('Searching');
		expect(label.getAttribute('data-reasoning-step-label')).toBe('true');
		expect(label.getAttribute('data-shimmer-text')).toBe('true');
		expect(label.getAttribute('data-active')).toBe('true');
		expect(label.getAttribute('data-status')).toBe('running');
		await expect.poll(() => label.getAttribute('data-text')).toBe('Searching');
		// Not a live region: the status line of the trigger tells the running step.
		expect(label.closest('[aria-live]')).toBeNull();

		await screen.rerender({ steps: [{ id: 'a', status: 'done', label: 'Searched' }] });
		expect(label.hasAttribute('data-active')).toBe(false);
		expect(label.getAttribute('data-settled')).toBe('true');
		expect(label.getAttribute('data-status')).toBe('done');
		await expect.poll(() => label.getAttribute('data-text')).toBe('Searched');
	});

	it('stops the shimmer under reduced motion, and the elapsed time still counts', async () => {
		mockReducedMotion(true);
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
		await render(ReasoningTest, {
			defaultOpen: true,
			streaming: true,
			steps: [{ id: 'a', status: 'running', label: 'Searching' }]
		});
		const label = byTestId('step-label-a')!;
		expect(label.getAttribute('data-reduced-motion')).toBe('true');
		const status = byTestId('trigger')!.parentElement!;
		expect(status.getAttribute('data-reduced-motion')).toBe('true');

		await vi.advanceTimersByTimeAsync(3000);
		await tick();
		expect(byTestId('elapsed')?.textContent).toBe('3s');
	});
});
