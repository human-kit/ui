import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ReasoningTest from '../root/reasoning-test.svelte';

function byTestId<T extends HTMLElement = HTMLElement>(id: string): T | null {
	return document.querySelector<T>(`[data-testid="${id}"]`);
}

function lines(count: number, from = 0) {
	return Array.from({ length: count }, (_, index) => `Line ${from + index}`).join('\n');
}

const SCROLLER = 'height: 100px; overflow-y: auto';

function distance(node: HTMLElement) {
	return node.scrollHeight - node.scrollTop - node.clientHeight;
}

describe('Reasoning.Content', () => {
	it('is not a live region, and takes the focus for the keyboard scroll', () => {
		render(ReasoningTest, { defaultOpen: true, streaming: true, text: 'Some text' });
		const content = byTestId('content')!;
		expect(content.hasAttribute('aria-live')).toBe(false);
		expect(content.closest('[aria-live]')).toBeNull();
		expect(content.hasAttribute('aria-busy')).toBe(false);
		expect(content.tabIndex).toBe(0);
		expect(content.getAttribute('data-reasoning-content')).toBe('true');
	});

	it('keeps the closed content in the DOM, hidden and inert', () => {
		render(ReasoningTest, { text: 'Hidden text' });
		const content = byTestId('content')!;
		expect(content.hidden).toBe(true);
		expect(content.inert).toBe(true);
		expect(content.textContent).toContain('Hidden text');
	});

	it('closes with no frame more when nothing moves', async () => {
		render(ReasoningTest, { defaultOpen: true, text: 'Some text' });
		const content = byTestId('content')!;
		expect(content.getBoundingClientRect().height).toBeGreaterThan(0);
		byTestId('trigger')!.click();
		await new Promise((resolve) => requestAnimationFrame(resolve));
		expect(content.getBoundingClientRect().height).toBe(0);
	});

	it('follows the new text to the end while the run streams', async () => {
		const screen = render(ReasoningTest, {
			defaultOpen: true,
			streaming: true,
			text: lines(30),
			contentStyle: SCROLLER
		});
		const content = byTestId('content')!;
		await expect.poll(() => distance(content)).toBeLessThanOrEqual(1);
		expect(content.scrollTop).toBeGreaterThan(0);

		await screen.rerender({ text: lines(60) });
		await expect.poll(() => distance(content)).toBeLessThanOrEqual(1);
		expect(content.getAttribute('data-at-bottom')).toBe('true');
		expect(byTestId('jump')).toBeNull();
	});

	it('stops when the user scrolls up, and starts again at the end', async () => {
		const onAtBottomChange = vi.fn();
		const screen = render(ReasoningTest, {
			defaultOpen: true,
			streaming: true,
			text: lines(30),
			contentStyle: SCROLLER,
			onAtBottomChange
		});
		const content = byTestId('content')!;
		await expect.poll(() => distance(content)).toBeLessThanOrEqual(1);

		content.scrollTop = 0;
		await expect.poll(() => content.hasAttribute('data-at-bottom')).toBe(false);
		expect(onAtBottomChange).toHaveBeenLastCalledWith(false);
		await expect.poll(() => byTestId('jump')).not.toBeNull();

		// New text does not move the content while the user reads above.
		await screen.rerender({ text: lines(60) });
		await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
		expect(content.scrollTop).toBe(0);

		// Back at the end, the follow starts again.
		content.scrollTop = content.scrollHeight;
		await expect.poll(() => content.getAttribute('data-at-bottom')).toBe('true');
		expect(onAtBottomChange).toHaveBeenLastCalledWith(true);
		await screen.rerender({ text: lines(90) });
		await expect.poll(() => distance(content)).toBeLessThanOrEqual(1);
	});

	it('keeps the focus in the content while text streams in', async () => {
		const screen = render(ReasoningTest, {
			defaultOpen: true,
			streaming: true,
			text: lines(5),
			contentStyle: SCROLLER,
			steps: [{ id: 'a', label: 'Read', detail: 'Detail' }]
		});
		const stepTrigger = byTestId<HTMLButtonElement>('step-trigger-a')!;
		stepTrigger.focus();
		for (let index = 0; index < 10; index++) {
			await screen.rerender({ text: lines(5 + index * 10) });
		}
		expect(document.activeElement).toBe(stepTrigger);
	});

	it('stops to observe when it goes', async () => {
		const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect');
		try {
			const screen = render(ReasoningTest, { defaultOpen: true, streaming: true });
			const before = disconnect.mock.calls.length;
			await screen.rerender({ mounted: false });
			expect(disconnect.mock.calls.length).toBeGreaterThan(before);
		} finally {
			disconnect.mockRestore();
		}
	});
});
