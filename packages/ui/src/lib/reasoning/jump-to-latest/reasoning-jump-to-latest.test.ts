import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ReasoningTest from '../root/reasoning-test.svelte';

function byTestId<T extends HTMLElement = HTMLElement>(id: string): T | null {
	return document.querySelector<T>(`[data-testid="${id}"]`);
}

function lines(count: number) {
	return Array.from({ length: count }, (_, index) => `Line ${index}`).join('\n');
}

const SCROLLER = 'height: 100px; overflow-y: auto';

function distance(node: HTMLElement) {
	return node.scrollHeight - node.scrollTop - node.clientHeight;
}

describe('Reasoning.JumpToLatest', () => {
	it('is not in the page while the content shows its end', async () => {
		render(ReasoningTest, {
			defaultOpen: true,
			streaming: true,
			text: lines(30),
			contentStyle: SCROLLER
		});
		const content = byTestId('content')!;
		await expect.poll(() => distance(content)).toBeLessThanOrEqual(1);
		expect(byTestId('jump')).toBeNull();
	});

	it('jumps to the latest text, and moves the focus to the content', async () => {
		const screen = render(ReasoningTest, {
			defaultOpen: true,
			streaming: true,
			text: lines(30),
			contentStyle: SCROLLER
		});
		const content = byTestId('content')!;
		await expect.poll(() => distance(content)).toBeLessThanOrEqual(1);
		content.scrollTop = 0;
		await expect.poll(() => byTestId('jump')).not.toBeNull();
		await screen.rerender({ text: lines(60) });

		const jump = byTestId<HTMLButtonElement>('jump')!;
		expect(jump.tagName).toBe('BUTTON');
		expect(jump.getAttribute('type')).toBe('button');
		jump.focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => distance(content)).toBeLessThanOrEqual(1);
		await expect.poll(() => byTestId('jump')).toBeNull();
		expect(content.getAttribute('data-at-bottom')).toBe('true');
		expect(document.activeElement).toBe(content);

		// The follow is on again.
		await screen.rerender({ text: lines(90) });
		await expect.poll(() => distance(content)).toBeLessThanOrEqual(1);
	});
});
