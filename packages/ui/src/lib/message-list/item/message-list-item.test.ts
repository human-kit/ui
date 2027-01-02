import { render } from 'vitest-browser-svelte';
import { describe, expect, it } from 'vitest';
import MessageListTest, { makeMessages } from '../root/message-list-test.svelte';
import MessageListItem from './message-list-item.svelte';

const frames = async (count = 4) => {
	for (let i = 0; i < count; i++) await new Promise((r) => requestAnimationFrame(r));
};
const entering = () =>
	[...document.querySelectorAll<HTMLElement>('article[data-entering]')].map(
		(item) => item.dataset.testid
	);
const byId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;

describe('MessageList.Item', () => {
	it('is an article with its position in the list', async () => {
		await render(MessageListTest, { items: makeMessages(3) });
		const item = byId('m1');
		expect(item.tagName).toBe('ARTICLE');
		expect(item.getAttribute('aria-posinset')).toBe('2');
		expect(item.getAttribute('aria-setsize')).toBe('3');
		expect(item.tabIndex).toBe(-1);
	});

	it('tells the messages of the user, and the one that streams', async () => {
		const { rerender } = await render(MessageListTest, { items: makeMessages(4), streaming: true });
		expect(byId('m0').dataset.own).toBe('true');
		expect(byId('m1').dataset.own).toBeUndefined();
		expect(byId('m2').dataset.streaming).toBeUndefined();
		expect(byId('m3').dataset.streaming).toBe('true');
		await rerender({ streaming: false });
		expect(byId('m3').dataset.streaming).toBeUndefined();
	});

	it('has data-focused while it has the focus', async () => {
		await render(MessageListTest, { items: makeMessages(3) });
		byId('m1').focus();
		await expect.poll(() => byId('m1').dataset.focused).toBe('true');
		byId('m1').blur();
		await expect.poll(() => byId('m1').dataset.focused).toBeUndefined();
	});

	it('has data-entering only for a message that came live, until its animation ends', async () => {
		const style = document.createElement('style');
		style.textContent =
			'@keyframes enter { from { opacity: 0 } } article[data-entering] { animation: enter 300ms }';
		document.head.append(style);
		const seen = new Set<string | undefined>();
		const observer = new MutationObserver(() => entering().forEach((id) => seen.add(id)));
		observer.observe(document.body, { attributes: true, childList: true, subtree: true });
		try {
			const all = makeMessages(120);
			const { rerender } = await render(MessageListTest, {
				items: all.slice(40, 100),
				isOwn: () => false
			});
			await frames();
			// Older messages.
			await rerender({ items: all.slice(20, 100) });
			await frames();
			expect(seen).toEqual(new Set());

			await rerender({ items: all.slice(20, 102) });
			expect(entering()).toEqual(['m100', 'm101']);
			expect(byId('m101').getAnimations().length).toBe(1);
			await expect.poll(entering).toEqual([]);

			// The rows leave the page and come back.
			byId('viewport').scrollTop = -3000;
			await expect.poll(() => byId('m101')).toBeNull();
			seen.clear();
			// This one comes far from the view: it does not enter when the user scrolls to it.
			await rerender({ items: all.slice(20, 103) });
			await frames();
			byId('viewport').scrollTop = 0;
			await expect.poll(() => byId('m102')).not.toBeNull();
			await frames();
			expect(seen).toEqual(new Set());
		} finally {
			observer.disconnect();
			style.remove();
		}
	});

	it('starts a CSS transition from `data-starting-style`, for a message that came live only', async () => {
		const style = document.createElement('style');
		style.textContent =
			'article { transition: opacity 200ms } article[data-starting-style] { opacity: 0 }';
		document.head.append(style);
		const started = new Set<string | undefined>();
		const onStart = (event: Event) => started.add((event.target as HTMLElement).dataset.testid);
		document.addEventListener('transitionrun', onStart);
		try {
			const all = makeMessages(61);
			const { rerender } = await render(MessageListTest, {
				items: all.slice(0, 60),
				isOwn: () => false
			});
			await frames();
			await rerender({ items: all });
			expect(byId('m60').hasAttribute('data-starting-style')).toBe(true);
			expect(getComputedStyle(byId('m60')).opacity).toBe('0');
			await expect.poll(() => byId('m60').hasAttribute('data-starting-style')).toBe(false);
			await expect.poll(() => [...started]).toEqual(['m60']);
			await expect.poll(entering).toEqual([]);
			expect(getComputedStyle(byId('m60')).opacity).toBe('1');
		} finally {
			document.removeEventListener('transitionrun', onStart);
			style.remove();
		}
	});

	it('enters when the user sends it from an older place, and in an empty chat', async () => {
		const seen = new Set<string | undefined>();
		const observer = new MutationObserver(() => entering().forEach((id) => seen.add(id)));
		observer.observe(document.body, { attributes: true, childList: true, subtree: true });
		const { rerender } = await render(MessageListTest, {
			items: makeMessages(60),
			isOwn: () => true
		});
		await frames();
		byId('viewport').scrollTop = -2000;
		await expect.poll(() => byId('m59')).toBeNull();
		await rerender({ items: makeMessages(61) });
		await expect.poll(() => [...seen]).toEqual(['m60']);
		await expect.poll(() => Math.abs(Math.round(byId('viewport').scrollTop))).toBe(0);
		// With no animation, it ends in the next frame.
		await expect.poll(entering).toEqual([]);

		// Another conversation, then an empty one.
		seen.clear();
		const other = makeMessages(3).map((message) => ({ ...message, id: `x${message.id}` }));
		await rerender({ items: other });
		await rerender({ items: [] });
		await frames();
		expect(seen).toEqual(new Set());
		await rerender({ items: makeMessages(1) });
		await expect.poll(() => [...seen]).toEqual(['m0']);
		observer.disconnect();
	});

	it('must be in a viewport', async () => {
		await expect(render(MessageListItem, {})).rejects.toThrow(
			'MessageList.Item must be used within MessageList.Viewport.'
		);
	});
});
