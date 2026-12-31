// @vitest-environment node

import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import MessageListTest, { makeMessages } from './message-list-test.svelte';

describe('MessageList SSR', () => {
	it('renders the latest messages, and the space of the others', () => {
		const { body } = render(MessageListTest, { props: { items: makeMessages(1000) } });
		expect(body).toContain('role="feed"');
		expect(body).toContain('flex-direction: column-reverse');
		expect(body).toContain('data-testid="m999"');
		expect(body).not.toContain('data-testid="m0"');
		expect(body.match(/data-message-list-item/g)!.length).toBeLessThan(40);
		expect(body).toMatch(/margin-top: \d{5}px/);
		expect(body).toContain('aria-posinset="1000"');
		expect(body).toContain('data-at-bottom');
		expect(body).not.toContain('data-testid="latest"');
	});

	it('renders an empty list', () => {
		const { body } = render(MessageListTest, { props: { items: [] } });
		expect(body).toContain('role="feed"');
		expect(body).not.toContain('data-message-list-item');
	});
});
