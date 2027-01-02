import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ReasoningTest from '../root/reasoning-test.svelte';

function byTestId<T extends HTMLElement = HTMLElement>(id: string): T | null {
	return document.querySelector<T>(`[data-testid="${id}"]`);
}

describe('Reasoning.SourcesTrigger', () => {
	it('is a disclosure button that toggles with Enter and Space', async () => {
		await render(ReasoningTest, { sources: [{ title: 'Page', url: 'https://example.com' }] });
		const trigger = byTestId<HTMLButtonElement>('sources-trigger')!;
		expect(trigger.getAttribute('data-reasoning-sources-trigger')).toBe('true');
		expect(trigger.getAttribute('aria-controls')).toBe(byTestId('sources-content')?.id);
		trigger.focus();
		await userEvent.keyboard('{Enter}');
		expect(trigger.getAttribute('aria-expanded')).toBe('true');
		await userEvent.keyboard(' ');
		expect(trigger.getAttribute('aria-expanded')).toBe('false');
	});
});
