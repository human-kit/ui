import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ReasoningTest from '../root/reasoning-test.svelte';

function byTestId<T extends HTMLElement = HTMLElement>(id: string): T | null {
	return document.querySelector<T>(`[data-testid="${id}"]`);
}

const SOURCES = [
	{ title: 'First page', url: 'https://example.com/a' },
	{ title: 'Second page', url: 'https://example.com/b', favicon: 'https://example.com/icon.png' }
];

describe('Reasoning.Sources', () => {
	it('shows the count, and expands the chip row to the list', async () => {
		const screen = await render(ReasoningTest, { sources: SOURCES });
		const sources = byTestId('sources')!;
		const trigger = byTestId<HTMLButtonElement>('sources-trigger')!;
		const content = byTestId('sources-content')!;
		expect(sources.getAttribute('data-reasoning-sources')).toBe('true');
		expect(sources.getAttribute('data-count')).toBe('2');
		expect(sources.hasAttribute('data-expanded')).toBe(false);
		expect(trigger.getAttribute('data-count')).toBe('2');
		expect(trigger.textContent?.trim()).toBe('2 sources');
		expect(trigger.getAttribute('aria-expanded')).toBe('false');
		expect(content.hidden).toBe(true);

		await userEvent.click(trigger);
		expect(sources.getAttribute('data-expanded')).toBe('true');
		expect(trigger.getAttribute('data-expanded')).toBe('true');
		expect(content.getAttribute('data-expanded')).toBe('true');
		expect(trigger.getAttribute('aria-expanded')).toBe('true');
		await expect.poll(() => content.querySelectorAll('a').length).toBe(2);
		expect(content.querySelector('a')?.getAttribute('href')).toBe('https://example.com/a');
		// The reasoning keeps its own state.
		expect(byTestId('trigger')?.getAttribute('aria-expanded')).toBe('false');

		await screen.rerender({
			sources: [...SOURCES, { title: 'Third', url: 'https://example.com/c' }]
		});
		expect(sources.getAttribute('data-count')).toBe('3');
		await expect.poll(() => content.querySelectorAll('a').length).toBe(3);
	});
});
