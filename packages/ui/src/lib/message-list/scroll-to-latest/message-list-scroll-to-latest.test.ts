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
		render(MessageListTest, { items: makeMessages(60) });
		await frames();
		expect(byId('latest')).toBeNull();
		await scrollTo(400);
		expect(byId('latest').getAttribute('type')).toBe('button');
		await page.getByTestId('latest').click();
		await expect.poll(() => Math.abs(Math.round(byId('viewport').scrollTop))).toBe(0);
		expect(byId('latest')).toBeNull();
	});

	it('counts the new messages, and less while the user scrolls to them', async () => {
		const { rerender } = render(MessageListTest, { items: makeMessages(60), isOwn: () => false });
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

	it('gives the focus to the viewport when it goes', async () => {
		render(MessageListTest, { items: makeMessages(60) });
		await frames();
		await scrollTo(400);
		byId('latest').focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => byId('latest')).toBeNull();
		expect(document.activeElement).toBe(byId('viewport'));
	});

	it('must be in a root', () => {
		expect(() => render(MessageListScrollToLatest, {})).toThrow(
			'MessageList.ScrollToLatest must be used within MessageList.Root.'
		);
	});
});
