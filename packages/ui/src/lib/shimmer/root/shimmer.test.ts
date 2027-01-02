import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ShimmerTest from './shimmer-test.svelte';

function byTestId<T extends HTMLElement = HTMLElement>(id: string): T | null {
	return document.querySelector<T>(`[data-testid="${id}"]`);
}

/** A `prefers-reduced-motion` query that the test controls. */
function mockReducedMotion(matches: boolean) {
	const listeners = new Set<() => void>();
	const query = {
		matches,
		media: '(prefers-reduced-motion: reduce)',
		addEventListener: (_: string, listener: () => void) => listeners.add(listener),
		removeEventListener: (_: string, listener: () => void) => listeners.delete(listener)
	};
	const spy = vi
		.spyOn(window, 'matchMedia')
		.mockImplementation(() => query as unknown as MediaQueryList);
	return {
		set(next: boolean) {
			query.matches = next;
			for (const listener of listeners) listener();
		},
		listeners,
		restore: () => spy.mockRestore()
	};
}

/** A sweep, as a design would draw it: it moves until the shimmer settles. */
function addSweepStyle(duration: number) {
	const style = document.createElement('style');
	style.textContent = `
		@keyframes test-sweep { from { background-position: 100% 0 } to { background-position: 0 0 } }
		[data-shimmer-text]:not([data-settled]) { animation: test-sweep ${duration}ms linear infinite; }
	`;
	document.head.append(style);
	return style;
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe('Shimmer.Root', () => {
	it('is a polite status region with the state of the run', async () => {
		await render(ShimmerTest);
		const root = byTestId('root');
		expect(root?.tagName).toBe('SPAN');
		expect(root?.getAttribute('role')).toBe('status');
		expect(root?.getAttribute('aria-live')).toBe('polite');
		expect(root?.getAttribute('aria-atomic')).toBe('true');
		expect(root?.getAttribute('data-shimmer-root')).toBe('true');
		expect(root?.getAttribute('data-active')).toBe('true');
		expect(root?.hasAttribute('data-settled')).toBe(false);
		expect(root?.getAttribute('class')).toBe('shimmer');
		// The busy state belongs on the region that the work fills, not on the status.
		expect(root?.hasAttribute('aria-busy')).toBe(false);
		expect(root?.textContent?.trim()).toBe('Thinking');
		expect(byTestId('root-tag')?.textContent).toBe('SPAN');
	});

	it('sets the duration of a pass as a CSS variable, and keeps a style of your own', async () => {
		const screen = await render(ShimmerTest);
		const root = byTestId('root') as HTMLElement;
		expect(root.style.getPropertyValue('--shimmer-duration')).toBe('2000ms');

		await screen.rerender({ duration: 1200, style: 'color: red' });
		expect(root.style.getPropertyValue('--shimmer-duration')).toBe('1200ms');
		expect(root.style.color).toBe('red');
	});

	it('gives the state to each part', async () => {
		const screen = await render(ShimmerTest, { labels: ['Searching'], elapsed: true });
		for (const id of ['text', 'status', 'elapsed']) {
			expect(byTestId(id)?.getAttribute('data-active')).toBe('true');
		}

		await screen.rerender({ active: false });
		for (const id of ['root', 'text', 'status', 'elapsed']) {
			expect(byTestId(id)?.hasAttribute('data-active')).toBe(false);
			expect(byTestId(id)?.getAttribute('data-settled')).toBe('true');
		}
	});

	it('settles at once without a running sweep, and starts again', async () => {
		const screen = await render(ShimmerTest);
		const root = byTestId('root');

		await screen.rerender({ active: false });
		expect(root?.hasAttribute('data-active')).toBe(false);
		expect(root?.getAttribute('data-settled')).toBe('true');

		await screen.rerender({ active: true });
		expect(root?.getAttribute('data-active')).toBe('true');
		expect(root?.hasAttribute('data-settled')).toBe(false);
	});

	it('lets the pass of a running sweep end before it settles', async () => {
		const style = addSweepStyle(300);
		try {
			const screen = await render(ShimmerTest);
			const root = byTestId('root');
			await expect.poll(() => byTestId('text')?.getAnimations().length ?? 0).toBeGreaterThan(0);

			await screen.rerender({ active: false });
			expect(root?.hasAttribute('data-active')).toBe(false);
			expect(root?.hasAttribute('data-settled')).toBe(false);
			await expect.poll(() => root?.getAttribute('data-settled'), { timeout: 1000 }).toBe('true');
			expect(byTestId('text')?.getAnimations()).toHaveLength(0);
		} finally {
			style.remove();
		}
	});

	it('does not wait for the pass when a new run starts first', async () => {
		const style = addSweepStyle(300);
		try {
			const screen = await render(ShimmerTest);
			const root = byTestId('root');
			await expect.poll(() => byTestId('text')?.getAnimations().length ?? 0).toBeGreaterThan(0);

			await screen.rerender({ active: false });
			await screen.rerender({ active: true });
			await new Promise((resolve) => setTimeout(resolve, 400));
			expect(root?.getAttribute('data-active')).toBe('true');
			expect(root?.hasAttribute('data-settled')).toBe(false);
		} finally {
			style.remove();
		}
	});

	it('settles at once when the user asks for less motion', async () => {
		const media = mockReducedMotion(true);
		const style = addSweepStyle(300);
		try {
			const screen = await render(ShimmerTest);
			await screen.rerender({ active: false });
			expect(byTestId('root')?.getAttribute('data-settled')).toBe('true');
		} finally {
			style.remove();
			media.restore();
		}
	});

	it('follows prefers-reduced-motion, and stops to listen when it goes', async () => {
		const media = mockReducedMotion(true);
		try {
			const screen = await render(ShimmerTest);
			const root = byTestId('root');
			expect(root?.getAttribute('data-reduced-motion')).toBe('true');
			expect(byTestId('text')?.getAttribute('data-reduced-motion')).toBe('true');

			media.set(false);
			await expect.poll(() => root?.hasAttribute('data-reduced-motion')).toBe(false);
			media.set(true);
			await expect.poll(() => root?.getAttribute('data-reduced-motion')).toBe('true');

			expect(media.listeners.size).toBe(1);
			await screen.rerender({ mounted: false });
			expect(media.listeners.size).toBe(0);
		} finally {
			media.restore();
		}
	});

	it('changes nothing in the live region while the sweep moves', async () => {
		const style = addSweepStyle(100);
		try {
			await render(ShimmerTest);
			const root = byTestId('root') as HTMLElement;
			await expect.poll(() => byTestId('text')?.getAnimations().length ?? 0).toBeGreaterThan(0);
			const records: MutationRecord[] = [];
			const observer = new MutationObserver((list) => records.push(...list));
			observer.observe(root, {
				attributes: true,
				characterData: true,
				childList: true,
				subtree: true
			});
			// Some passes of the sweep.
			await new Promise((resolve) => setTimeout(resolve, 350));
			observer.disconnect();
			expect(records).toEqual([]);
		} finally {
			style.remove();
		}
	});
});
