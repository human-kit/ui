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
		await render(ReasoningTest, {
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
		const screen = await render(ReasoningTest, {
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

	it('keeps the follow when text arrives before the scroll event of the jump', async () => {
		await render(ReasoningTest, {
			defaultOpen: true,
			streaming: true,
			text: lines(30),
			contentStyle: SCROLLER
		});
		const content = byTestId('content')!;
		await expect.poll(() => distance(content)).toBeLessThanOrEqual(1);
		content.scrollTop = 0;
		await expect.poll(() => byTestId('jump')).not.toBeNull();

		byTestId('jump')!.click();
		// Only microtasks: no frame, thus no scroll event, comes before the new text.
		for (let count = 0; count < 10; count++) await null;
		expect(byTestId('jump')).toBeNull();
		// The layout without the button moves the position up.
		expect(distance(content)).toBeLessThanOrEqual(1);
		byTestId('text')!.append(`\n${lines(10)}`);

		for (let count = 0; count < 3; count++) await new Promise(requestAnimationFrame);
		expect(content.getAttribute('data-at-bottom')).toBe('true');
		expect(distance(content)).toBeLessThanOrEqual(1);
	});
});
