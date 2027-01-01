import { render } from 'vitest-browser-svelte';
import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import MessageListTest, { makeMessages } from '../root/message-list-test.svelte';
import MessageListScrollToLatest from './message-list-scroll-to-latest.svelte';

const frames = async (count = 4) => {
	for (let i = 0; i < count; i++) await new Promise((r) => requestAnimationFrame(r));
};
const byId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const scrollTo = async (distance: number) => {
	byId('viewport').scrollTop = -distance;
	await frames();
};

describe('MessageList.ScrollToLatest', () => {
	it('is in the page only while the list does not follow', async () => {
		await render(MessageListTest, { items: makeMessages(60) });
		await frames();
		expect(byId('latest')).toBeNull();
		await scrollTo(400);
		expect(byId('latest').getAttribute('type')).toBe('button');
		await page.getByTestId('latest').click();
		await expect.poll(() => Math.abs(Math.round(byId('viewport').scrollTop))).toBe(0);
		await expect.poll(() => byId('latest')).toBeNull();
	});

	it('counts the new messages, and less while the user scrolls to them', async () => {
		const { rerender } = await render(MessageListTest, {
			items: makeMessages(60),
			isOwn: () => false
		});
		await frames();
		await scrollTo(900);
		expect(byId('latest').dataset.unread).toBeUndefined();
		await rerender({ items: makeMessages(66) });
		await frames();
		expect(byId('latest').dataset.unread).toBe('6');
		expect(byId('latest').textContent).toContain('6 new messages');
		await scrollTo(150);
		expect(Number(byId('latest').dataset.unread)).toBeLessThan(6);
	});

	it('shows its press, and ends it when the browser takes the finger for a scroll', async () => {
		await render(MessageListTest, { items: makeMessages(60) });
		await frames();
		await scrollTo(400);
		const button = byId('latest');
		const init = { bubbles: true, pointerId: 7, pointerType: 'touch', isPrimary: true };
		button.dispatchEvent(new PointerEvent('pointerdown', init));
		expect(button.hasAttribute('data-pressed')).toBe(true);
		button.dispatchEvent(new PointerEvent('pointercancel', init));
		expect(button.hasAttribute('data-pressed')).toBe(false);
	});

	it('starts a CSS transition from `data-starting-style`, and ends it at `data-ending-style`', async () => {
		const style = document.createElement('style');
		style.textContent =
			'[data-testid=latest] { transition: opacity 200ms }' +
			'[data-testid=latest]:is([data-starting-style], [data-ending-style]) { opacity: 0 }';
		document.head.append(style);
		// The start lasts one frame: a poll can miss it.
		let started = 0;
		const observer = new MutationObserver(() => {
			if (byId('latest')?.hasAttribute('data-starting-style')) started++;
		});
		observer.observe(document.body, { childList: true, subtree: true });
		try {
			await render(MessageListTest, { items: makeMessages(60) });
			await frames();
			byId('viewport').scrollTop = -400;
			await expect.poll(() => byId('latest')).not.toBeNull();
			await expect.poll(() => byId('latest').getAnimations().length).toBe(1);
			expect(started).toBeGreaterThan(0);
			await expect.poll(() => getComputedStyle(byId('latest')).opacity).toBe('1');
			byId('viewport').scrollTop = 0;
			await expect.poll(() => byId('latest').hasAttribute('data-ending-style')).toBe(true);
			await expect.poll(() => byId('latest')).toBeNull();
		} finally {
			observer.disconnect();
			style.remove();
		}
	});

	it('gives the focus to the viewport when it goes', async () => {
		await render(MessageListTest, { items: makeMessages(60) });
		await frames();
		await scrollTo(400);
		byId('latest').focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => byId('latest')).toBeNull();
		expect(document.activeElement).toBe(byId('viewport'));
	});

	it('plays its enter and its exit, and takes no focus and no click while it leaves', async () => {
		const style = document.createElement('style');
		style.textContent =
			'@keyframes show { from { opacity: 0 } } @keyframes hide { to { opacity: 0 } }' +
			'[data-testid=latest][data-entering] { animation: show 100ms }' +
			'[data-testid=latest][data-exiting] { animation: hide 300ms forwards }';
		document.head.append(style);
		try {
			const props = { items: makeMessages(60), isOwn: () => false };
			const { rerender } = await render(MessageListTest, props);
			await frames();
			byId('viewport').scrollTop = -400;
			await expect.poll(() => byId('latest')?.dataset.entering).toBe('true');
			await expect.poll(() => byId('latest').dataset.entering).toBeUndefined();
			await rerender({ items: makeMessages(62) });
			await frames();
			byId('latest').focus();
			byId('viewport').scrollTop = 0;
			await expect.poll(() => byId('latest').dataset.exiting).toBe('true');
			const button = byId('latest');
			expect(document.activeElement).toBe(byId('viewport'));
			expect(button.inert).toBe(true);
			button.focus();
			expect(document.activeElement).toBe(byId('viewport'));
			const { left, top } = button.getBoundingClientRect();
			expect(document.elementFromPoint(left + 5, top + 5)).not.toBe(button);
			// The text does not change while the button leaves.
			expect(button.textContent).toContain('2 new messages');
			await expect.poll(() => byId('latest')).toBeNull();
		} finally {
			style.remove();
		}
	});

	it('comes back when the user scrolls up during the exit', async () => {
		const style = document.createElement('style');
		style.textContent =
			'@keyframes hide { to { opacity: 0 } } [data-testid=latest][data-exiting] { animation: hide 2s }';
		document.head.append(style);
		try {
			await render(MessageListTest, { items: makeMessages(60) });
			await frames();
			await scrollTo(400);
			const button = byId('latest');
			await scrollTo(0);
			expect(button.dataset.exiting).toBe('true');
			await scrollTo(400);
			expect(byId('latest')).toBe(button);
			expect(button.dataset.exiting).toBeUndefined();
			expect(button.inert).toBe(false);
		} finally {
			style.remove();
		}
	});

	it('must be in a root', async () => {
		await expect(render(MessageListScrollToLatest, {})).rejects.toThrow(
			'MessageList.ScrollToLatest must be used within MessageList.Root.'
		);
	});
});
