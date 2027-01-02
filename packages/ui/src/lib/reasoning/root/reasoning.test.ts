import { tick } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ReasoningSpreadTest from './reasoning-spread-test.svelte';
import ReasoningTest from './reasoning-test.svelte';

function byTestId<T extends HTMLElement = HTMLElement>(id: string): T | null {
	return document.querySelector<T>(`[data-testid="${id}"]`);
}

function trigger() {
	return byTestId<HTMLButtonElement>('trigger')!;
}

function isOpen() {
	return trigger().getAttribute('aria-expanded') === 'true';
}

describe('Reasoning.Root', () => {
	it('links the trigger and the content, and toggles with a click', async () => {
		await render(ReasoningTest, { text: 'Some reasoning' });
		const button = trigger();
		const content = byTestId('content')!;
		expect(button.tagName).toBe('BUTTON');
		expect(button.getAttribute('aria-expanded')).toBe('false');
		expect(button.getAttribute('aria-controls')).toBe(content.id);
		expect(content.hidden).toBe(true);
		expect(byTestId('root')?.getAttribute('data-reasoning-root')).toBe('true');

		await userEvent.click(button);
		expect(isOpen()).toBe(true);
		expect(content.hidden).toBe(false);
		expect(content.getAttribute('role')).toBe('region');
		expect(content.getAttribute('aria-labelledby')).toBe(button.id);
		await expect.poll(() => content.textContent).toContain('Some reasoning');

		await userEvent.click(button);
		expect(isOpen()).toBe(false);
	});

	it('toggles with Enter and Space', async () => {
		await render(ReasoningTest);
		trigger().focus();
		await userEvent.keyboard('{Enter}');
		expect(isOpen()).toBe(true);
		await userEvent.keyboard(' ');
		expect(isOpen()).toBe(false);
		expect(document.activeElement).toBe(trigger());
	});

	it('starts open with defaultOpen, and writes back to bind:open', async () => {
		const onOpenChange = vi.fn();
		await render(ReasoningTest, { defaultOpen: true, onOpenChange });
		expect(isOpen()).toBe(true);
		await userEvent.click(trigger());
		expect(isOpen()).toBe(false);
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	it('follows a controlled open, and only reports the request', async () => {
		const onOpenChange = vi.fn();
		const screen = await render(ReasoningTest, { open: false, controlledOpen: true, onOpenChange });
		await userEvent.click(trigger());
		expect(onOpenChange).toHaveBeenCalledWith(true);
		expect(isOpen()).toBe(false);
		await screen.rerender({ open: true });
		expect(isOpen()).toBe(true);
	});

	it('shows the run in data-streaming on the root, the trigger and the content', async () => {
		const screen = await render(ReasoningTest, { streaming: true });
		expect(byTestId('root')?.getAttribute('data-streaming')).toBe('true');
		expect(trigger().getAttribute('data-streaming')).toBe('true');
		expect(byTestId('content')?.getAttribute('data-streaming')).toBe('true');
		await screen.rerender({ streaming: false });
		expect(byTestId('root')?.hasAttribute('data-streaming')).toBe(false);
		expect(trigger().hasAttribute('data-streaming')).toBe(false);
	});

	it('puts the live region of the shimmer around the button, not in it', async () => {
		await render(ReasoningTest, { streaming: true });
		const status = trigger().parentElement!;
		expect(status.getAttribute('role')).toBe('status');
		expect(status.getAttribute('aria-live')).toBe('polite');
		expect(status.getAttribute('data-reasoning-status')).toBe('true');
		expect(status.getAttribute('data-active')).toBe('true');
		expect(trigger().querySelector('[role="status"]')).toBeNull();
	});

	it('shows the label of the running step in the trigger', async () => {
		const screen = await render(ReasoningTest, {
			streaming: true,
			steps: [{ id: 'a', kind: 'search', status: 'running', label: 'Searching the web' }]
		});
		await expect.poll(() => byTestId('status-text')?.textContent).toBe('Searching the web');
		await screen.rerender({
			steps: [{ id: 'a', kind: 'search', status: 'done', label: 'Searching the web' }]
		});
		await expect.poll(() => byTestId('status-text')?.textContent).toBe('Thinking');
	});
});

describe('Reasoning.Root, auto open and collapse', () => {
	beforeEach(() => {
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	async function advance(ms: number) {
		await vi.advanceTimersByTimeAsync(ms);
		await tick();
	}

	it('opens at the start of a run with autoOpen', async () => {
		const screen = await render(ReasoningTest, { autoOpen: true });
		expect(isOpen()).toBe(false);
		await screen.rerender({ streaming: true });
		expect(isOpen()).toBe(true);
	});

	it('is open from the first render for a run in progress with autoOpen', async () => {
		await render(ReasoningTest, { autoOpen: true, streaming: true });
		expect(isOpen()).toBe(true);
	});

	it('closes collapseDelay after the end of the run with autoCollapse', async () => {
		const screen = await render(ReasoningTest, {
			autoOpen: true,
			autoCollapse: true,
			collapseDelay: 500,
			streaming: true
		});
		expect(isOpen()).toBe(true);
		await screen.rerender({ streaming: false });
		await advance(499);
		expect(isOpen()).toBe(true);
		await advance(1);
		expect(isOpen()).toBe(false);
	});

	it('keeps the state that the user set during the run', async () => {
		const screen = await render(ReasoningTest, {
			autoOpen: true,
			autoCollapse: true,
			collapseDelay: 0,
			streaming: true
		});
		// The user closes and opens again during the run: the content stays open at the end.
		trigger().click();
		await tick();
		trigger().click();
		await tick();
		expect(isOpen()).toBe(true);
		await screen.rerender({ streaming: false });
		await advance(1000);
		expect(isOpen()).toBe(true);

		// A new run gives the auto behavior back.
		await screen.rerender({ streaming: true });
		await screen.rerender({ streaming: false });
		await advance(0);
		expect(isOpen()).toBe(false);
	});

	it('does not open again after the user closed it during the run', async () => {
		const screen = await render(ReasoningTest, { autoOpen: true, streaming: true });
		trigger().click();
		await tick();
		expect(isOpen()).toBe(false);
		await screen.rerender({ text: 'More text' });
		expect(isOpen()).toBe(false);
	});

	it('cancels the auto close when the user toggles in the delay', async () => {
		const screen = await render(ReasoningTest, {
			autoOpen: true,
			autoCollapse: true,
			collapseDelay: 1000,
			streaming: true
		});
		await screen.rerender({ streaming: false });
		await advance(500);
		// The user closes and opens it again: the content stays open.
		trigger().click();
		await tick();
		trigger().click();
		await tick();
		await advance(2000);
		expect(isOpen()).toBe(true);
	});

	it('requests the auto changes through onOpenChange when controlled', async () => {
		const onOpenChange = vi.fn();
		const screen = await render(ReasoningTest, {
			open: false,
			controlledOpen: true,
			onOpenChange,
			autoOpen: true
		});
		await screen.rerender({ streaming: true });
		expect(onOpenChange).toHaveBeenCalledWith(true);
		expect(isOpen()).toBe(false);
	});

	it('counts the time of the run, and changes the live region once at the end', async () => {
		const screen = await render(ReasoningTest, { streaming: true });
		const status = trigger().parentElement!;
		const elapsed = byTestId('elapsed')!;
		expect(elapsed.getAttribute('aria-hidden')).toBe('true');

		// The readable text of the live region, without the parts hidden from a screen reader.
		const readable = () => {
			const clone = status.cloneNode(true) as HTMLElement;
			for (const hidden of clone.querySelectorAll('[aria-hidden="true"]')) hidden.remove();
			return clone.textContent?.replace(/\s+/g, ' ').trim();
		};
		const heard = [readable()];
		const observer = new MutationObserver(() => {
			const text = readable() ?? '';
			if (heard[heard.length - 1] !== text) heard.push(text);
		});
		observer.observe(status, {
			attributes: true,
			characterData: true,
			childList: true,
			subtree: true
		});

		await advance(12_300);
		expect(elapsed.textContent).toBe('12s');
		expect(heard).toEqual(['Thinking']);

		await screen.rerender({ streaming: false });
		await tick();
		observer.disconnect();
		expect(elapsed.hasAttribute('aria-hidden')).toBe(false);
		expect(readable()).toBe('Thought for 12s');
		// One readable change: the final text. The seconds that counted were never readable.
		expect(heard).toEqual(['Thinking', 'Thought for 12s']);
		await advance(5000);
		expect(elapsed.textContent).toBe('12s');
	});

	describe('the auto close while the focus is in the content', () => {
		const steps = [
			{ id: 's1', status: 'error' as const, label: 'Search', detail: 'The search failed.' }
		];

		async function endTheRunWithTheFocusOn(testId: string) {
			const screen = await render(ReasoningTest, {
				autoOpen: true,
				autoCollapse: true,
				collapseDelay: 500,
				streaming: true,
				steps
			});
			await screen.rerender({ streaming: false });
			const target = byTestId<HTMLElement>(testId)!;
			target.focus();
			expect(document.activeElement).toBe(target);
			await advance(2000);
			return { screen, target };
		}

		it.each(['step-retry-s1', 'step-trigger-s1'])(
			'keeps the content open and the focus on %s, and closes when the focus leaves',
			async (testId) => {
				const { target } = await endTheRunWithTheFocusOn(testId);
				expect(isOpen()).toBe(true);
				expect(document.activeElement).toBe(target);
				trigger().focus();
				await advance(0);
				expect(isOpen()).toBe(false);
				expect(document.activeElement).toBe(trigger());
			}
		);

		it('keeps the focus when the parent spreads its props', async () => {
			const props = { autoOpen: true, autoCollapse: true, collapseDelay: 500, streaming: true };
			const screen = await render(ReasoningSpreadTest, props);
			const target = byTestId<HTMLElement>('inside')!;
			target.focus();
			await screen.rerender({ streaming: false });
			await advance(2000);
			expect(isOpen()).toBe(true);
			expect(document.activeElement).toBe(target);
			trigger().focus();
			await advance(0);
			expect(isOpen()).toBe(false);
		});

		it('does not close for a focus that moves inside the content', async () => {
			await endTheRunWithTheFocusOn('step-retry-s1');
			byTestId<HTMLElement>('step-trigger-s1')!.focus();
			await advance(1000);
			expect(isOpen()).toBe(true);
		});

		it('does not close after a toggle of the user while it waits', async () => {
			await endTheRunWithTheFocusOn('step-retry-s1');
			trigger().click();
			await tick();
			trigger().click();
			await tick();
			trigger().focus();
			await advance(1000);
			expect(isOpen()).toBe(true);
		});

		it('does not close after a new run starts while it waits', async () => {
			const { screen } = await endTheRunWithTheFocusOn('step-retry-s1');
			await screen.rerender({ streaming: true });
			trigger().focus();
			await advance(1000);
			expect(isOpen()).toBe(true);
		});
	});

	describe('the auto close while the user reads the content', () => {
		const steps = [{ id: 's1', label: 'Search', detail: 'The result of the search.' }];
		const text = Array.from({ length: 30 }, (_, index) => `Line ${index}`).join('\n');

		const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
		const content = () => byTestId<HTMLElement>('content')!;

		async function inARun(props: Record<string, unknown> = {}) {
			const screen = await render(ReasoningTest, {
				autoOpen: true,
				autoCollapse: true,
				collapseDelay: 500,
				streaming: true,
				contentStyle: 'height: 100px; overflow-y: auto',
				text,
				steps,
				...props
			});
			// The panel and its observers need some frames before the text is at its end for good.
			for (let count = 0; count < 6; count++) await frame();
			return screen;
		}

		async function endTheRun(screen: Awaited<ReturnType<typeof inARun>>) {
			await screen.rerender({ streaming: false });
			await advance(1000);
		}

		async function scrollUp() {
			content().scrollTop -= 60;
			await frame();
			await frame();
			expect(content().hasAttribute('data-at-bottom')).toBe(false);
		}

		it('closes a content that the user did not touch', async () => {
			const screen = await inARun();
			await endTheRun(screen);
			expect(isOpen()).toBe(false);
		});

		it('stays open after the user scrolled up', async () => {
			const screen = await inARun();
			await scrollUp();
			await endTheRun(screen);
			expect(isOpen()).toBe(true);
		});

		it('stays open after the user scrolled up and came back to the end', async () => {
			const screen = await inARun();
			await scrollUp();
			content().scrollTop = content().scrollHeight;
			await expect.poll(() => content().hasAttribute('data-at-bottom')).toBe(true);
			await endTheRun(screen);
			expect(isOpen()).toBe(true);
		});

		it('stays open after a scroll up in the delay', async () => {
			const screen = await inARun();
			await screen.rerender({ streaming: false });
			await scrollUp();
			await advance(1000);
			expect(isOpen()).toBe(true);
		});

		it('stays open while the user has a text selection in it', async () => {
			const screen = await inARun();
			getSelection()!.selectAllChildren(byTestId('text')!);
			await endTheRun(screen);
			expect(isOpen()).toBe(true);
			getSelection()!.removeAllRanges();
		});

		it('closes with a text selection outside of it', async () => {
			const screen = await inARun();
			getSelection()!.selectAllChildren(byTestId('status-text')!);
			await endTheRun(screen);
			expect(isOpen()).toBe(false);
			getSelection()!.removeAllRanges();
		});

		it('stays open after the user opened a step in it', async () => {
			const screen = await inARun();
			// Safari and iOS give no focus to a button that the user presses.
			byTestId('step-trigger-s1')!.click();
			await endTheRun(screen);
			expect(isOpen()).toBe(true);
		});

		it('closes after a press on text, also in an open part around the content', async () => {
			const screen = await inARun();
			screen.container.setAttribute('aria-expanded', 'true');
			byTestId('text')!.click();
			await endTheRun(screen);
			expect(isOpen()).toBe(false);
		});

		it('gives the auto close back with the next run', async () => {
			const screen = await inARun();
			byTestId('step-trigger-s1')!.click();
			await endTheRun(screen);
			await screen.rerender({ streaming: true });
			await frame();
			await endTheRun(screen);
			expect(isOpen()).toBe(false);
		});

		it('stays open for a run after the user opened it by hand', async () => {
			const screen = await inARun({ streaming: false });
			trigger().click();
			await tick();
			trigger().blur();
			await screen.rerender({ streaming: true });
			await frame();
			await endTheRun(screen);
			expect(isOpen()).toBe(true);
		});
	});

	it('clears its timers when it goes', async () => {
		const screen = await render(ReasoningTest, {
			autoCollapse: true,
			collapseDelay: 5000,
			streaming: true
		});
		await screen.rerender({ streaming: false });
		expect(vi.getTimerCount()).toBeGreaterThan(0);
		await screen.rerender({ mounted: false });
		expect(vi.getTimerCount()).toBe(0);
	});
});
