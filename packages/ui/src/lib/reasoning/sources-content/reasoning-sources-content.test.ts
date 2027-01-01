import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ReasoningTest from '../root/reasoning-test.svelte';

function byTestId<T extends HTMLElement = HTMLElement>(id: string): T | null {
	return document.querySelector<T>(`[data-testid="${id}"]`);
}

describe('Reasoning.SourcesContent', () => {
	it('is closed at the start, without the list in the DOM', async () => {
		await render(ReasoningTest, { sources: [{ title: 'Page', url: 'https://example.com' }] });
		const content = byTestId('sources-content')!;
		expect(content.getAttribute('data-reasoning-sources-content')).toBe('true');
		expect(content.hidden).toBe(true);
		expect(content.querySelector('a')).toBeNull();
	});
});
