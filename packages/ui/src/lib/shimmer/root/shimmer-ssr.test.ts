// @vitest-environment node

import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'svelte/server';
import ShimmerTest from './shimmer-test.svelte';

afterEach(() => {
	vi.useRealTimers();
});

describe('Shimmer SSR', () => {
	it('renders the status region, the state and the text before hydration', () => {
		const { body } = render(ShimmerTest, {
			props: { labels: ['Searching', 'Reading'], elapsed: true }
		});
		expect(body).toContain('role="status"');
		expect(body).toContain('aria-live="polite"');
		expect(body).toContain('aria-atomic="true"');
		expect(body).toContain('data-shimmer-root="true"');
		expect(body).toContain('data-active="true"');
		expect(body).not.toContain('data-settled');
		expect(body).not.toContain('data-reduced-motion');
		expect(body).not.toContain('aria-busy');
		expect(body).toContain('style="--shimmer-duration: 2000ms"');
		expect(body).toContain('Thinking');
		expect(body).toMatch(/data-text="Searching"[^>]*>Searching</);
		expect(body).toContain('data-index="0"');
		expect(body).toMatch(/aria-hidden="true"[^>]*>0s</);
	});

	it('renders a run that does not run as settled, with the elapsed time for the reader', () => {
		const end = Date.now();
		const { body } = render(ShimmerTest, {
			props: { active: false, elapsed: true, startedAt: end - 65_000, endedAt: end, duration: 900 }
		});
		expect(body).not.toContain('data-active');
		expect(body).toContain('data-settled="true"');
		expect(body).toContain('style="--shimmer-duration: 900ms"');
		expect(body).toMatch(/data-shimmer-elapsed="true"[^>]*>1m 5s</);
		expect(body).not.toContain('aria-hidden');
	});

	it('starts no timer on the server', () => {
		vi.useFakeTimers();
		render(ShimmerTest, { props: { labels: ['Searching', 'Reading'], elapsed: true } });
		expect(vi.getTimerCount()).toBe(0);
	});
});
