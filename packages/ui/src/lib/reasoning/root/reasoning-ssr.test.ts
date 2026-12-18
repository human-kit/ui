// @vitest-environment node

import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'svelte/server';
import ReasoningTest from './reasoning-test.svelte';

function getTag(source: string, marker: string) {
	const markerIndex = source.indexOf(marker);
	if (markerIndex === -1) return '';
	const tagStart = source.lastIndexOf('<', markerIndex);
	const tagEnd = source.indexOf('>', markerIndex);
	if (tagStart === -1 || tagEnd === -1) return '';
	return source.slice(tagStart, tagEnd + 1);
}

const STEPS = [
	{ id: 'a', kind: 'search', status: 'done' as const, label: 'Searched', detail: 'Results' },
	{ id: 'b', kind: 'tool', status: 'error' as const, label: 'Fetch' }
];

afterEach(() => {
	vi.useRealTimers();
});

describe('Reasoning SSR', () => {
	it('renders the closed reasoning with its attributes', () => {
		const { body } = render(ReasoningTest, {
			props: { text: 'Hidden reasoning', steps: STEPS }
		});
		const root = getTag(body, 'data-testid="root"');
		const trigger = getTag(body, 'data-testid="trigger"');
		const content = getTag(body, 'data-testid="content"');
		expect(root).toContain('data-reasoning-root="true"');
		expect(root).not.toContain('data-open');
		expect(trigger).toContain('aria-expanded="false"');
		expect(trigger).toContain('data-reasoning-trigger="true"');
		expect(content).toContain('hidden');
		expect(content).toContain('inert');
		expect(content).toContain('role="region"');
		expect(content).not.toContain('aria-live');
		// The content stays in the DOM, closed: the steps give their state to the trigger.
		expect(body).toContain('Hidden reasoning');
		expect(getTag(body, 'data-testid="step-b"')).toContain('data-status="error"');
	});

	it('renders a run in progress open with autoOpen, with the status line', () => {
		const { body } = render(ReasoningTest, {
			props: { streaming: true, autoOpen: true, text: 'Thinking text', steps: STEPS }
		});
		const root = getTag(body, 'data-testid="root"');
		const trigger = getTag(body, 'data-testid="trigger"');
		const content = getTag(body, 'data-testid="content"');
		expect(root).toContain('data-streaming="true"');
		expect(root).toContain('data-open="true"');
		expect(trigger).toContain('aria-expanded="true"');
		expect(trigger).toContain('data-streaming="true"');
		expect(content).not.toContain('hidden');
		expect(content).toContain('data-at-bottom="true"');
		expect(getTag(body, 'data-reasoning-status')).toContain('role="status"');
		expect(getTag(body, 'data-testid="elapsed"')).toContain('aria-hidden="true"');
		const step = getTag(body, 'data-testid="step-a"');
		expect(step).toContain('role="listitem"');
		expect(step).toContain('data-kind="search"');
		expect(step).toContain('data-status="done"');
		expect(getTag(body, 'data-testid="steps"')).toContain('role="list"');
		expect(body).toContain('data-reasoning-step-retry');
		expect(body).not.toContain('data-reasoning-jump-to-latest');
	});

	it('renders the sources with their count', () => {
		const { body } = render(ReasoningTest, {
			props: { sources: [{ title: 'Page', url: 'https://example.com' }] }
		});
		const sources = getTag(body, 'data-testid="sources"');
		expect(sources).toContain('data-count="1"');
		expect(sources).not.toContain('data-expanded');
		expect(getTag(body, 'data-testid="sources-trigger"')).toContain('aria-expanded="false"');
	});

	it('starts no timer on the server', () => {
		vi.useFakeTimers();
		render(ReasoningTest, {
			props: {
				streaming: true,
				autoOpen: true,
				autoCollapse: true,
				steps: [{ id: 'a', status: 'running' as const, label: 'Search' }]
			}
		});
		expect(vi.getTimerCount()).toBe(0);
	});
});
