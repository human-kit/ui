import { tick } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ShimmerTest from '../root/shimmer-test.svelte';
import ElapsedChildrenTest from './shimmer-elapsed-children-test.svelte';
import { formatElapsed } from './format.js';

function byTestId<T extends HTMLElement = HTMLElement>(id: string): T | null {
	return document.querySelector<T>(`[data-testid="${id}"]`);
}

async function advance(ms: number) {
	await vi.advanceTimersByTimeAsync(ms);
	await tick();
}

describe('formatElapsed', () => {
	it('writes seconds, minutes and hours, without a zero part at the end', () => {
		expect(formatElapsed(0)).toBe('0s');
		expect(formatElapsed(12)).toBe('12s');
		expect(formatElapsed(12.9)).toBe('12s');
		expect(formatElapsed(-3)).toBe('0s');
		expect(formatElapsed(60)).toBe('1m');
		expect(formatElapsed(65)).toBe('1m 5s');
		expect(formatElapsed(3599)).toBe('59m 59s');
		expect(formatElapsed(3600)).toBe('1h');
		expect(formatElapsed(3720)).toBe('1h 2m');
	});
});

describe('Shimmer.Elapsed', () => {
	beforeEach(() => {
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it('counts the seconds of the run, hidden from the screen reader', async () => {
		await render(ShimmerTest, { elapsed: true });
		const elapsed = byTestId('elapsed');
		expect(elapsed?.tagName).toBe('SPAN');
		expect(elapsed?.getAttribute('data-shimmer-elapsed')).toBe('true');
		expect(elapsed?.textContent).toBe('0s');
		expect(elapsed?.getAttribute('aria-hidden')).toBe('true');

		await advance(999);
		expect(elapsed?.textContent).toBe('0s');
		await advance(1);
		expect(elapsed?.textContent).toBe('1s');
		await advance(64_000);
		expect(elapsed?.textContent).toBe('1m 5s');
		expect(elapsed?.getAttribute('aria-hidden')).toBe('true');
	});

	it('keeps its last value when the run stops, and comes back to the screen reader', async () => {
		const screen = await render(ShimmerTest, { elapsed: true });
		const elapsed = byTestId('elapsed');
		await advance(12_400);
		expect(elapsed?.textContent).toBe('12s');

		await screen.rerender({ active: false });
		expect(elapsed?.textContent).toBe('12s');
		expect(elapsed?.hasAttribute('aria-hidden')).toBe(false);
		expect(vi.getTimerCount()).toBe(0);

		await advance(10_000);
		expect(elapsed?.textContent).toBe('12s');
	});

	it('changes the live region once, when the count stops', async () => {
		const screen = await render(ShimmerTest, { text: 'Thinking', elapsed: true });
		const root = byTestId('root') as HTMLElement;
		const changes: string[] = [];
		const observer = new MutationObserver((records) => {
			for (const record of records) {
				const node = record.target as Element;
				const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
				if (record.type === 'attributes') {
					if (record.attributeName === 'aria-hidden') changes.push('shown');
					continue;
				}
				if (!element?.closest('[aria-hidden="true"]')) changes.push(element?.textContent ?? '');
			}
		});
		observer.observe(root, {
			attributes: true,
			attributeFilter: ['aria-hidden'],
			characterData: true,
			childList: true,
			subtree: true
		});

		await advance(30_000);
		expect(changes).toEqual([]);
		await screen.rerender({ active: false });
		observer.disconnect();
		expect(changes).toEqual(['shown']);
		expect(byTestId('elapsed')?.textContent).toBe('30s');
	});

	it('starts again from zero for a new run', async () => {
		const screen = await render(ShimmerTest, { elapsed: true });
		await advance(5000);
		await screen.rerender({ active: false });
		await advance(5000);
		await screen.rerender({ active: true });
		expect(byTestId('elapsed')?.textContent).toBe('0s');
		await advance(2000);
		expect(byTestId('elapsed')?.textContent).toBe('2s');
	});

	it('counts from startedAt', async () => {
		await render(ShimmerTest, { elapsed: true, startedAt: new Date(Date.now() - 64_500) });
		expect(byTestId('elapsed')?.textContent).toBe('1m 4s');
		// The next whole second of the count, not one second after mount.
		await advance(500);
		expect(byTestId('elapsed')?.textContent).toBe('1m 5s');
	});

	it('shows a run that ended before, with startedAt and endedAt', async () => {
		const end = Date.now() - 1000;
		await render(ShimmerTest, { elapsed: true, startedAt: end - 12_000, endedAt: end });
		const elapsed = byTestId('elapsed');
		expect(elapsed?.textContent).toBe('12s');
		expect(elapsed?.hasAttribute('aria-hidden')).toBe(false);
		expect(vi.getTimerCount()).toBe(0);
	});

	it('uses format for the text', async () => {
		await render(ShimmerTest, {
			elapsed: true,
			format: (seconds: number) => `${seconds} seconds`
		});
		await advance(3000);
		expect(byTestId('elapsed')?.textContent).toBe('3 seconds');
	});

	it('gives the seconds, the text and the state to its children', async () => {
		const screen = await render(ElapsedChildrenTest, { active: true });
		const elapsed = byTestId('elapsed');
		expect(elapsed?.textContent).toBe('Thinking for 0s');
		await advance(4000);
		expect(elapsed?.textContent).toBe('Thinking for 4s');

		await screen.rerender({ active: false });
		expect(elapsed?.textContent).toBe('Thought for 4s (4)');
	});

	it('clears its timer when it goes', async () => {
		const screen = await render(ShimmerTest, { elapsed: true });
		await advance(1500);
		expect(vi.getTimerCount()).toBe(1);
		await screen.rerender({ mounted: false });
		expect(vi.getTimerCount()).toBe(0);
	});
});
