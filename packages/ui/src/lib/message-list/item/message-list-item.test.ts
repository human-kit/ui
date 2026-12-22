import { render } from 'vitest-browser-svelte';
import { describe, expect, it } from 'vitest';
import MessageListTest, { makeMessages } from '../root/message-list-test.svelte';
import MessageListItem from './message-list-item.svelte';

const byId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;

describe('MessageList.Item', () => {
	it('is an article with its position in the list', () => {
		render(MessageListTest, { items: makeMessages(3) });
		const item = byId('m1');
		expect(item.tagName).toBe('ARTICLE');
		expect(item.getAttribute('aria-posinset')).toBe('2');
		expect(item.getAttribute('aria-setsize')).toBe('3');
		expect(item.tabIndex).toBe(-1);
	});

	it('tells the messages of the user, and the one that streams', async () => {
		const { rerender } = render(MessageListTest, { items: makeMessages(4), streaming: true });
		expect(byId('m0').dataset.own).toBe('true');
		expect(byId('m1').dataset.own).toBeUndefined();
		expect(byId('m2').dataset.streaming).toBeUndefined();
		expect(byId('m3').dataset.streaming).toBe('true');
		await rerender({ streaming: false });
		expect(byId('m3').dataset.streaming).toBeUndefined();
	});

	it('has data-focused while it has the focus', async () => {
		render(MessageListTest, { items: makeMessages(3) });
		byId('m1').focus();
		await expect.poll(() => byId('m1').dataset.focused).toBe('true');
		byId('m1').blur();
		await expect.poll(() => byId('m1').dataset.focused).toBeUndefined();
	});

	it('must be in a viewport', () => {
		expect(() => render(MessageListItem, {})).toThrow(
			'MessageList.Item must be used within MessageList.Viewport.'
		);
	});
});
