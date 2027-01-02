import { tick } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ReasoningTest from '../root/reasoning-test.svelte';
import StepElapsedTest from './reasoning-step-elapsed-test.svelte';
import StepStateTest from './reasoning-step-state-test.svelte';

function byTestId<T extends HTMLElement = HTMLElement>(id: string): T | null {
	return document.querySelector<T>(`[data-testid="${id}"]`);
}

describe('Reasoning.Step', () => {
	it('shows its kind and its status, and follows a new status', async () => {
		const screen = await render(ReasoningTest, {
			defaultOpen: true,
			steps: [
				{ id: 'a', kind: 'search', status: 'pending', label: 'Search' },
				{ id: 'b', kind: 'my-tool', status: 'error', label: 'Tool' },
				{ id: 'c', label: 'Think' }
			]
		});
		const a = byTestId('step-a')!;
		expect(a.getAttribute('data-reasoning-step')).toBe('true');
		expect(a.getAttribute('role')).toBe('listitem');
		expect(a.getAttribute('data-kind')).toBe('search');
		expect(a.getAttribute('data-status')).toBe('pending');
		expect(byTestId('step-b')?.getAttribute('data-kind')).toBe('my-tool');
		expect(byTestId('step-b')?.getAttribute('data-status')).toBe('error');
		expect(byTestId('step-c')?.hasAttribute('data-kind')).toBe(false);
		expect(byTestId('step-c')?.getAttribute('data-status')).toBe('done');

		for (const status of ['running', 'done'] as const) {
			await screen.rerender({
				steps: [{ id: 'a', kind: 'search', status, label: 'Search' }]
			});
			expect(byTestId('step-a')).toBe(a);
			expect(a.getAttribute('data-status')).toBe(status);
		}
	});

	it('gives its state to the children', async () => {
		const screen = await render(StepStateTest, { status: 'running', duration: 1500 });
		const state = () => JSON.parse(byTestId('state')!.textContent!);
		expect(state()).toEqual({
			kind: 'search',
			status: 'running',
			label: 'Search',
			duration: 1500,
			open: false
		});
		await screen.rerender({ status: 'done', duration: undefined, startedAt: 1000, endedAt: 4000 });
		expect(state()).toMatchObject({ status: 'done', duration: 3000 });
	});

	it('counts the time of its run, and keeps the last value', async () => {
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
		try {
			const { rerender } = await render(StepElapsedTest, { status: 'pending', label: 'Search' });
			const elapsed = () => byTestId('elapsed')?.textContent;
			const later = async (ms: number) => {
				await vi.advanceTimersByTimeAsync(ms);
				await tick();
			};
			// The step waits for the steps before it.
			await later(20_000);
			await rerender({ status: 'running' });
			expect(elapsed()).toBe('0s');
			await later(3000);
			expect(elapsed()).toBe('3s');
			await rerender({ status: 'error' });
			await later(5000);
			expect(elapsed()).toBe('3s');
			// A retry is a new run.
			await rerender({ status: 'running' });
			expect(elapsed()).toBe('0s');
			await later(2000);
			await rerender({ status: 'done' });
			expect(elapsed()).toBe('2s');
			// The times of the props win.
			await rerender({ duration: 7000 });
			expect(elapsed()).toBe('7s');
		} finally {
			vi.useRealTimers();
		}
	});

	it('works without a root', async () => {
		const onRetry = vi.fn();
		await render(StepStateTest, { status: 'error', onRetry });
		expect(byTestId('step')?.getAttribute('data-status')).toBe('error');
	});
});
