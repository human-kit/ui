import { render } from 'vitest-browser-svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import type { MessageListContext } from '../types.js';
import MessageListTest, { makeMessages } from './message-list-test.svelte';

const byId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const viewport = () => byId('viewport')!;
const items = () => [...document.querySelectorAll<HTMLElement>('[data-message-list-item]')];

/** The place of a message in the viewport. */
function topOf(id: string) {
	return byId(id)!.getBoundingClientRect().top - viewport().getBoundingClientRect().top;
}
function bottomOf(id: string) {
	return viewport().getBoundingClientRect().bottom - byId(id)!.getBoundingClientRect().bottom;
}

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
async function frames(count = 4) {
	for (let i = 0; i < count; i++) await frame();
}

async function setup(props: Record<string, unknown> = {}) {
	let context!: MessageListContext;
	const view = await render(MessageListTest, {
		props: { ...props, onContext: (value: MessageListContext) => (context = value) }
	});
	await frames();
	return { rerender: view.rerender, unmount: view.unmount, context };
}

/** Moves the scroll to `distance` from the end, as a user does. */
async function scrollTo(distance: number) {
	viewport().scrollTop = -distance;
	await frames();
}

/** The first message that starts in the viewport. */
function firstVisible() {
	return items().find((item) => topOf(item.dataset.testid!) >= 0)!.dataset.testid!;
}

afterEach(() => getSelection()?.removeAllRanges());

describe('MessageList.Root', () => {
	it('starts at the latest message', async () => {
		await setup({ items: makeMessages(200) });
		expect(bottomOf('m199')).toBeCloseTo(0, 0);
		expect(viewport().dataset.atBottom).toBe('true');
		expect(byId('root')!.dataset.atBottom).toBe('true');
		expect(byId('latest')).toBeNull();
	});

	it('tells the message at the top edge', async () => {
		const { rerender, context } = await setup({ items: makeMessages(200) });
		const atTop = () => {
			const top = viewport().getBoundingClientRect().top;
			return items().find((item) => item.getBoundingClientRect().bottom > top + 0.5)!.dataset
				.testid;
		};
		expect(context.firstVisibleKey).toBe(atTop());
		for (const distance of [130, 1000, 5000]) {
			await scrollTo(distance);
			expect(context.firstVisibleKey).toBe(atTop());
		}
		// Older messages do not change it.
		const before = context.firstVisibleKey;
		const older = makeMessages(20).map((message) => ({ ...message, id: `old-${message.id}` }));
		await rerender({ items: [...older, ...makeMessages(200)] });
		await frames();
		expect(context.firstVisibleKey).toBe(before);
		await rerender({ items: [] });
		await frames();
		expect(context.firstVisibleKey).toBeUndefined();
	});

	it('tells the first unread message, and keeps it until the user sends a message', async () => {
		const all = makeMessages(80).map((message) => ({ ...message, from: 'agent' as const }));
		const { rerender, context } = await setup({ items: all.slice(0, 50) });
		await rerender({ items: all.slice(0, 51) });
		await frames();
		// The user saw this one.
		expect(context.firstUnreadKey).toBeUndefined();
		await scrollTo(500);
		await rerender({ items: all.slice(0, 53) });
		await rerender({ items: all.slice(0, 54) });
		await frames();
		expect(context.unread).toBe(3);
		expect(context.firstUnreadKey).toBe('m51');
		// The divider stays while the user reads, and with a new message at the end.
		context.scrollToLatest({ behavior: 'instant' });
		await rerender({ items: all.slice(0, 55) });
		await frames();
		expect(context.unread).toBe(0);
		expect(context.firstUnreadKey).toBe('m51');
		// The next messages that the user does not see.
		await scrollTo(500);
		await rerender({ items: all.slice(0, 56) });
		await frames();
		expect(context.firstUnreadKey).toBe('m55');
		await rerender({ items: [...all.slice(0, 56), { id: 'me', from: 'user', text: 'Hi' }] });
		await frames();
		expect(context.firstUnreadKey).toBeUndefined();
	});

	it('does not count an unread message that goes away', async () => {
		const list = makeMessages(50);
		const [a, b, c] = ['a', 'b', 'c'].map((id) => ({ id, from: 'agent' as const, text: id }));
		const { rerender, context } = await setup({ items: list });
		const unread = () => [context.unread, context.firstUnreadKey];
		await scrollTo(1000);
		await rerender({ items: [...list, a, b, c] });
		await frames();
		expect(unread()).toEqual([3, 'a']);
		// The first one goes away, and one of them gets another id.
		await rerender({ items: [...list, b, c] });
		await rerender({ items: [...list, b, { ...c, id: 'server' }] });
		await frames();
		expect(unread()).toEqual([2, 'b']);
		expect(byId('latest')!.textContent).toContain('2 new messages');
		// An older message goes away: nothing changes for the unread ones.
		await rerender({ items: [...list.slice(0, -1), b, { ...c, id: 'server' }] });
		await frames();
		expect(unread()).toEqual([2, 'b']);
		await rerender({ items: list.slice(0, -1) });
		await frames();
		expect(unread()).toEqual([0, undefined]);
		expect(byId('latest')!.textContent).toContain('Scroll to the latest message');
	});

	it('forgets the first unread message in another conversation', async () => {
		const { rerender, context } = await setup({ items: makeMessages(50), isOwn: undefined });
		await scrollTo(500);
		const { length } = makeMessages(50);
		await rerender({
			items: [...makeMessages(length), { id: 'new', from: 'agent', text: 'New' }]
		});
		await frames();
		expect(context.firstUnreadKey).toBe('new');
		await rerender({ items: [{ id: 'other', from: 'agent', text: 'Other' }] });
		await frames();
		expect(context.firstUnreadKey).toBeUndefined();
	});

	it('puts a short transcript at the top', async () => {
		await setup({ items: [{ id: 'a', from: 'user', text: 'Hello' }] });
		expect(topOf('a')).toBeCloseTo(0, 0);
	});

	it('keeps only the messages near the viewport in the page', async () => {
		await setup({ items: makeMessages(10_000) });
		expect(items().length).toBeLessThan(40);
		// The full height is there for the scrollbar.
		expect(viewport().scrollHeight).toBeGreaterThan(500_000);
	});

	it('follows a message that grows', async () => {
		const list = makeMessages(50);
		const { rerender } = await setup({ items: list, streaming: true });
		for (let i = 1; i <= 10; i++) {
			await rerender({
				items: [...list.slice(0, -1), { ...list[49], text: 'word\n'.repeat(i * 3) }]
			});
			await frame();
			expect(bottomOf('m49')).toBeCloseTo(0, 0);
		}
		expect(viewport().dataset.atBottom).toBe('true');
	});

	it('follows new messages', async () => {
		const { rerender } = await setup({ items: makeMessages(50), isOwn: () => false });
		await rerender({ items: makeMessages(52) });
		await frames();
		expect(bottomOf('m51')).toBeCloseTo(0, 0);
	});

	it('stops when the user scrolls up, and the text stays while a message grows', async () => {
		const list = makeMessages(50);
		const onAtBottomChange = vi.fn();
		const { rerender } = await setup({ items: list, onAtBottomChange });
		await scrollTo(300);
		expect(onAtBottomChange.mock.calls).toEqual([[false]]);
		expect(viewport().hasAttribute('data-at-bottom')).toBe(false);
		const id = firstVisible();
		const top = topOf(id);
		for (let i = 1; i <= 5; i++) {
			await rerender({
				items: [...list.slice(0, -1), { ...list[49], text: 'word\n'.repeat(i * 10) }]
			});
			await frames(2);
			// The browser rounds the scroll position, and the rounding does not add up.
			expect(Math.abs(topOf(id) - top)).toBeLessThan(1);
		}
	});

	it('lets the user go with a small scroll while a message grows', async () => {
		const list = makeMessages(50);
		const { rerender } = await setup({ items: list });
		await scrollTo(5);
		const top = topOf('m48');
		for (let i = 1; i <= 5; i++) {
			await rerender({
				items: [...list.slice(0, -1), { ...list[49], text: 'word\n'.repeat(i * 3) }]
			});
			await frames(2);
			expect(Math.abs(topOf('m48') - top)).toBeLessThan(1);
		}
		expect(viewport().hasAttribute('data-at-bottom')).toBe(false);
	});

	it('does not drift when a message grows by parts of a pixel', async () => {
		const list = makeMessages(50);
		const { rerender } = await setup({ items: list });
		await scrollTo(300);
		const id = firstVisible();
		const top = topOf(id);
		for (let i = 1; i <= 20; i++) {
			await rerender({ items: [...list.slice(0, -1), { ...list[49], height: 40 + i * 10.4 }] });
			await frames(2);
		}
		expect(Math.abs(topOf(id) - top)).toBeLessThan(1);
	});

	// The list moves the position to keep the text in place. A smooth scroll would stay behind.
	it('keeps the text in place with smooth scrolling on the viewport', async () => {
		const list = makeMessages(50);
		const { rerender } = await setup({
			items: list,
			style: 'height: 400px; font: 16px/20px monospace; scroll-behavior: smooth'
		});
		viewport().scrollTo({ top: -300, behavior: 'instant' });
		await frames();
		const id = firstVisible();
		const top = topOf(id);
		for (let i = 1; i <= 5; i++) {
			await rerender({
				items: [...list.slice(0, -1), { ...list[49], text: 'word\n'.repeat(i * 10) }]
			});
			await frames(2);
			expect(Math.abs(topOf(id) - top)).toBeLessThan(1);
		}
	});

	it('follows again when the user comes back to the end', async () => {
		const onAtBottomChange = vi.fn();
		const { rerender } = await setup({ items: makeMessages(50), onAtBottomChange });
		await scrollTo(300);
		await scrollTo(10);
		expect(onAtBottomChange.mock.calls).toEqual([[false], [true]]);
		await rerender({ items: makeMessages(52), isOwn: () => false });
		await frames();
		expect(bottomOf('m51')).toBeCloseTo(0, 0);
	});

	it('keeps the text in place when older messages come at the start', async () => {
		const { rerender } = await setup({ items: makeMessages(30) });
		await scrollTo(600);
		const id = firstVisible();
		const top = topOf(id);
		await rerender({ items: makeMessages(80, -50) });
		await frames();
		expect(topOf(id)).toBeCloseTo(top, 0);
		expect(byId(id)!.getAttribute('aria-setsize')).toBe('80');
	});

	it('keeps the text in place when the oldest message loses its date', async () => {
		const older = makeMessages(100, -40);
		const { rerender, context } = await setup({
			items: makeMessages(60),
			withHeader: true,
			withFirstLine: true
		});
		await scrollTo(1e6);
		await scrollTo(1e6);
		const place = viewport().scrollTop;
		let before = topOf('m0');
		expect(before).toBeCloseTo(80, 0);
		await rerender({ items: older });
		await frames();
		expect(topOf('m0')).toBeCloseTo(before, 0);
		// No write: it would stop the momentum of a touch scroll.
		expect(viewport().scrollTop).toBe(place);

		// The same after a jump to the oldest message, whose target is new.
		context.scrollToMessage('m-40', { behavior: 'instant' });
		await frames();
		before = topOf('m-40');
		await rerender({ items: makeMessages(140, -80) });
		await frames();
		expect(topOf('m-40')).toBeCloseTo(before, 0);
	});

	it('keeps the text in place while the user scrolls to messages with no measure yet', async () => {
		await setup({ items: makeMessages(2000), estimatedHeight: 30 });
		await scrollTo(500);
		for (let step = 0; step < 15; step++) {
			const id = firstVisible();
			const top = topOf(id);
			viewport().scrollTop -= 170;
			await frames(3);
			expect(topOf(id)).toBeCloseTo(top + 170, 0);
			expect(items().length).toBeGreaterThan(3);
		}
	});

	it('shows the messages after a jump to a far place', async () => {
		await setup({ items: makeMessages(5000) });
		await scrollTo(200_000);
		const rect = viewport().getBoundingClientRect();
		const hit = document.elementFromPoint(rect.left + 10, rect.top + 200);
		expect(hit?.closest('[data-message-list-item]')).not.toBeNull();
	});

	it('keeps the text in place when a message above changes its height', async () => {
		const list = makeMessages(40);
		const { rerender } = await setup({ items: list });
		await scrollTo(500);
		const id = firstVisible();
		const top = topOf(id);
		const above = list.findIndex((message) => message.id === id) - 3;
		await rerender({
			items: list.map((message, index) => (index === above ? { ...message, height: 500 } : message))
		});
		await frames();
		expect(topOf(id)).toBeCloseTo(top, 0);
	});

	it('keeps the text in place when a message below goes away', async () => {
		const list = makeMessages(40);
		const { rerender } = await setup({ items: list });
		await scrollTo(800);
		const id = firstVisible();
		const top = topOf(id);
		await rerender({ items: list.filter((message) => message.id !== 'm38') });
		await frames();
		expect(topOf(id)).toBeCloseTo(top, 0);
	});

	it('does not count a message as new when only its id changes', async () => {
		const list = makeMessages(30);
		const { rerender, context } = await setup({ items: list });
		await scrollTo(500);
		await rerender({ items: [...list.slice(0, -1), { ...list[29], id: 'server-id' }] });
		await frames();
		expect(context.unread).toBe(0);
	});

	it('goes to a message that got another id, in the window and out of it', async () => {
		const list = makeMessages(50);
		const { rerender, context } = await setup({ items: list });
		const rename = (...indexes: number[]) =>
			list.map((message, index) =>
				indexes.includes(index) ? { ...message, id: `s${index}` } : message
			);
		// The question gets the id of the server while the answer after it grows.
		await rerender({ items: rename(48), streaming: true });
		await frames();
		expect(context.scrollToMessage('m48')).toBe(false);
		expect(context.scrollToMessage('s48', { align: 'end', behavior: 'instant' })).toBe(true);
		await frames();
		expect(bottomOf('s48')).toBeCloseTo(0, 0);

		await rerender({ items: rename(48, 10), streaming: true });
		await frames();
		expect(context.scrollToMessage('s10', { behavior: 'instant' })).toBe(true);
		await frames();
		expect(topOf('s10')).toBeCloseTo(0, 0);
		expect(context.firstVisibleKey).toBe('s10');
		expect(context.scrollToMessage('none')).toBe(false);
	});

	it('shows another conversation at its end', async () => {
		const { rerender } = await setup({ items: makeMessages(30) });
		await scrollTo(500);
		await rerender({ items: makeMessages(60, 1000) });
		await frames();
		expect(bottomOf('m1059')).toBeCloseTo(0, 0);
		expect(viewport().dataset.atBottom).toBe('true');
	});

	it('works when it starts hidden', async () => {
		const host = document.createElement('div');
		host.style.display = 'none';
		document.body.append(host);
		await render(MessageListTest, { props: { items: makeMessages(100) }, target: host });
		await frames();
		host.style.display = '';
		await frames(8);
		expect(bottomOf('m99')).toBeCloseTo(0, 0);
		host.remove();
	});

	it('leaves no observer and no listener after it goes', async () => {
		const disconnect = vi.spyOn(ResizeObserver.prototype, 'disconnect');
		const remove = vi.spyOn(AbortController.prototype, 'abort');
		const { unmount } = await setup({ items: makeMessages(100) });
		await scrollTo(300);
		unmount();
		expect(disconnect).toHaveBeenCalled();
		expect(remove).toHaveBeenCalled();
		disconnect.mockRestore();
		remove.mockRestore();
	});
});

describe('MessageList context', () => {
	it('gives the state and the actions', async () => {
		const { context, rerender } = await setup({ items: makeMessages(300), isOwn: () => false });
		expect(context.atBottom).toBe(true);
		expect(context.scrollToMessage('nothing')).toBe(false);
		expect(context.scrollToMessage('m20')).toBe(true);
		await frames(8);
		expect(topOf('m20')).toBeCloseTo(0, 0);
		expect(context.atBottom).toBe(false);
		await rerender({ items: makeMessages(303) });
		expect(context.unread).toBe(3);
		context.scrollToLatest({ behavior: 'instant' });
		await frames(8);
		expect(bottomOf('m302')).toBeCloseTo(0, 0);
		expect(context.unread).toBe(0);
	});

	it('goes at once to a far message, also when each message is in the page', async () => {
		const { context } = await setup({ items: makeMessages(300), virtualized: false });
		const scrolls = vi.spyOn(viewport(), 'scrollTo');
		const smooth = () =>
			scrolls.mock.calls.filter(([to]) => (to as unknown as ScrollToOptions).behavior === 'smooth');
		context.scrollToMessage('m5');
		await frames(2);
		expect(topOf('m5')).toBeCloseTo(0, 0);
		expect(smooth()).toHaveLength(0);
		// A near one, and a far one on request, scroll smoothly.
		context.scrollToMessage('m10');
		expect(smooth()).toHaveLength(1);
		context.scrollToMessage('m200', { behavior: 'smooth' });
		expect(smooth()).toHaveLength(2);
	});

	it('scrolls with each alignment, and moves the focus on request', async () => {
		const { context } = await setup({ items: makeMessages(300) });
		context.scrollToMessage('m100', { align: 'end', behavior: 'instant' });
		// Each new row brings its height, and the list corrects the place: it takes some frames.
		await expect.poll(() => byId('m100') && Math.abs(Math.round(bottomOf('m100')))).toBe(0);
		context.scrollToMessage('m50', { align: 'center', behavior: 'instant', focus: true });
		const offCenter = () => (byId('m50') ? Math.abs(topOf('m50') - bottomOf('m50')) : 999);
		await expect.poll(offCenter).toBeLessThan(2);
		await frames(8);
		expect(offCenter()).toBeLessThan(2);
		expect(document.activeElement).toBe(byId('m50'));
		// It is in view now: the nearest place is this one.
		const top = topOf('m50');
		context.scrollToMessage('m50', { align: 'nearest', behavior: 'instant' });
		await frames();
		expect(topOf('m50')).toBeCloseTo(top, 0);
	});
});

describe('MessageList that is not displayed, as in a closed tab', () => {
	const show = async (shown: boolean) => {
		byId('root')!.hidden = !shown;
		await frames();
	};

	it('keeps the text in place when new messages come', async () => {
		const list = makeMessages(60);
		const { rerender, context } = await setup({ items: list });
		await scrollTo(1500);
		const id = firstVisible();
		const top = topOf(id);
		await show(false);
		const answers = makeMessages(5, 60).map((message) => ({ ...message, from: 'agent' as const }));
		await rerender({ items: [...makeMessages(20, -20), ...list, ...answers] });
		await show(true);
		expect(firstVisible()).toBe(id);
		expect(topOf(id)).toBeCloseTo(top, 0);
		expect(context.unread).toBe(5);
	});

	it('shows another conversation at its end', async () => {
		const { rerender, context } = await setup({ items: makeMessages(60) });
		await scrollTo(1500);
		await show(false);
		await rerender({ items: makeMessages(60, 1000) });
		await show(true);
		expect(context.atBottom).toBe(true);
		expect(bottomOf('m1059')).toBeCloseTo(0, 0);
	});

	it('goes to a message, and to a new message of the user', async () => {
		const list = makeMessages(200);
		const { rerender, context } = await setup({ items: list });
		await show(false);
		context.scrollToMessage('m50');
		await show(true);
		expect(context.firstVisibleKey).toBe('m50');
		expect(topOf('m50')).toBeCloseTo(0, 0);
		await show(false);
		await rerender({ items: [...list, { id: 'q', from: 'user', text: 'Question' }] });
		await show(true);
		expect(bottomOf('q')).toBeCloseTo(0, 0);
	});
});

describe('MessageList messages of the user', () => {
	it('scrolls to a new message of the user from any place', async () => {
		const { rerender, context } = await setup({ items: makeMessages(50) });
		await scrollTo(1500);
		await rerender({ items: makeMessages(51) });
		await expect.poll(() => byId('m50') && Math.abs(Math.round(bottomOf('m50')))).toBe(0);
		expect(context.unread).toBe(0);
		expect(context.atBottom).toBe(true);
	});

	it('puts a new message of the user at the top with anchor="start"', async () => {
		const list = makeMessages(50);
		const { rerender, context } = await setup({ items: list, anchor: 'start' });
		const question = { id: 'q', from: 'user' as const, text: 'Question', height: 40 };
		await rerender({ items: [...list, question] });
		await expect.poll(() => Math.abs(Math.round(topOf('q')))).toBe(0);
		// The answer grows below it, and the question does not move.
		for (let i = 1; i <= 6; i++) {
			const answer = { id: 'a', from: 'agent' as const, text: 'word\n'.repeat(i * 2), height: 0 };
			await rerender({ items: [...list, question, answer], streaming: true });
			await frames(2);
			expect(topOf('q')).toBeCloseTo(0, 0);
		}
		expect(context.atBottom).toBe(true);
		// Longer than the viewport: the start of the answer stays, and the button comes.
		const answer = { id: 'a', from: 'agent' as const, text: 'word\n'.repeat(60), height: 0 };
		await rerender({ items: [...list, question, answer] });
		await frames();
		expect(topOf('q')).toBeCloseTo(0, 0);
		expect(context.atBottom).toBe(false);
		await page.getByTestId('latest').click();
		await expect.poll(() => Math.abs(Math.round(bottomOf('a')))).toBe(0);
		expect(context.atBottom).toBe(true);
	});

	it('keeps the question at the top when it gets the id of the server', async () => {
		const list = makeMessages(50);
		const { rerender } = await setup({ items: list, anchor: 'start' });
		const question = { id: 'q', from: 'user' as const, text: 'Question', height: 40 };
		const answer = { id: 'a', from: 'agent' as const, text: 'word\nword', height: 0 };
		await rerender({ items: [...list, question] });
		await expect.poll(() => Math.abs(Math.round(topOf('q')))).toBe(0);
		// Before the answer, with its first words, and while it grows.
		await rerender({ items: [...list, { ...question, id: 's1' }] });
		await frames();
		expect(topOf('s1')).toBeCloseTo(0, 0);
		await rerender({ items: [...list, { ...question, id: 's2' }, answer], streaming: true });
		await frames();
		expect(topOf('s2')).toBeCloseTo(0, 0);
		await rerender({ items: [...list, { ...question, id: 's3' }, answer], streaming: true });
		await frames();
		expect(topOf('s3')).toBeCloseTo(0, 0);
	});
});

describe('MessageList and the place of each message after a change', () => {
	const list = makeMessages(60);
	const without = (id: string) => list.filter((message) => message.id !== id);
	const older = makeMessages(20, -20);

	it('keeps the focus in the page when older messages come and one goes away', async () => {
		const { rerender } = await setup({ items: list });
		byId('m58')!.focus();
		await rerender({ items: [...older, ...list] });
		await rerender({ items: [...older, ...without('m40')] });
		await frames();
		await scrollTo(3000);
		expect(byId('m57')).toBeNull();
		expect(document.activeElement).toBe(byId('m58'));
	});

	it('keeps the unread messages when older ones come, and when one takes the place of another', async () => {
		const [a, b, c] = ['a', 'b', 'c'].map((id) => ({ id, from: 'agent' as const, text: id }));
		const { rerender, context } = await setup({ items: list });
		await scrollTo(1000);
		await rerender({ items: [...list, a, b] });
		await rerender({ items: [...older, ...list, a, b] });
		await frames();
		expect([context.unread, context.firstUnreadKey]).toEqual([2, 'a']);
		// An answer that the app makes again.
		await rerender({ items: [...older, ...list, a, c] });
		await frames();
		expect([context.unread, context.firstUnreadKey]).toEqual([2, 'a']);
		// The user read all of them: a message that goes away leaves nothing to count.
		context.scrollToLatest({ behavior: 'instant' });
		await scrollTo(1000);
		await rerender({ items: [...older, ...without('m10'), a, c] });
		await frames();
		expect(context.unread).toBe(0);
		await rerender({ items: [...older, ...without('m10'), a, c, b] });
		await frames();
		expect([context.unread, context.firstUnreadKey]).toEqual([1, 'b']);
	});

	it('keeps the question at the top when an older message goes away', async () => {
		const question = { id: 'q', from: 'user' as const, text: 'Question', height: 40 };
		const { rerender } = await setup({ items: list, anchor: 'start' });
		await rerender({ items: [...list, question] });
		await expect.poll(() => Math.abs(Math.round(topOf('q')))).toBe(0);
		await rerender({ items: [...without('m30'), question] });
		await frames();
		expect(topOf('q')).toBeCloseTo(0, 0);
		await rerender({ items: [...older, ...without('m30'), question] });
		await frames();
		expect(topOf('q')).toBeCloseTo(0, 0);
	});

	it('keeps the selected messages in the page when older ones come', async () => {
		const { rerender } = await setup({ items: list });
		getSelection()!.selectAllChildren(byId('m58')!);
		await frames();
		await rerender({ items: [...older, ...list] });
		await scrollTo(4000);
		expect(byId('m58')).not.toBeNull();
		expect(getSelection()!.toString()).toContain('Message 58');
	});

	it('arrives at a message with a smooth scroll while older ones come', async () => {
		const { rerender, context } = await setup({ items: list });
		await scrollTo(1500);
		context.scrollToMessage('m50', { behavior: 'smooth' });
		await frames(2);
		await rerender({ items: [...older, ...list] });
		await expect.poll(() => Math.abs(Math.round(topOf('m50'))), { timeout: 3000 }).toBe(0);
	});

	it('does not go to the end after the user stops the smooth scroll', async () => {
		const { context } = await setup({ items: list });
		await scrollTo(700);
		context.scrollToLatest();
		await frames(2);
		viewport().dispatchEvent(new WheelEvent('wheel', { deltaY: -1 }));
		// Another place than the first one: the smooth scroll can have made no step yet.
		viewport().scrollTo({ top: -900, behavior: 'instant' });
		await new Promise((resolve) => setTimeout(resolve, 1200));
		expect(viewport().scrollTop).toBe(-900);
		expect(context.atBottom).toBe(false);
	});
});

describe('MessageList and the text selection', () => {
	it('does not follow while the user selects text', async () => {
		const list = makeMessages(50);
		const { rerender } = await setup({ items: list });
		getSelection()!.selectAllChildren(byId('m48')!);
		await frames();
		const top = topOf('m48');
		await rerender({ items: [...list.slice(0, -1), { ...list[49], height: 700 }] });
		await frames();
		expect(topOf('m48')).toBeCloseTo(top, 0);
		getSelection()!.removeAllRanges();
		await expect.poll(() => Math.abs(Math.round(bottomOf('m49')))).toBe(0);
	});

	const others = (count: number) =>
		makeMessages(50 + count).map((message, index) =>
			index < 50 ? message : { ...message, from: 'agent' as const }
		);

	it('tells that new messages are below while the user selects text', async () => {
		const { rerender, context } = await setup({ items: makeMessages(50) });
		getSelection()!.selectAllChildren(byId('m48')!);
		await frames();
		expect(context.atBottom).toBe(true);
		const top = topOf('m48');
		await rerender({ items: others(2) });
		await frames();
		expect(topOf('m48')).toBeCloseTo(top, 0);
		expect(context.atBottom).toBe(false);
		expect(viewport().dataset.atBottom).toBeUndefined();
		expect(byId('latest')!.textContent!.trim()).toBe('2 new messages');
		// It follows again when the selection goes.
		getSelection()!.removeAllRanges();
		await expect.poll(() => Math.abs(Math.round(bottomOf('m51')))).toBe(0);
		expect(context.atBottom).toBe(true);
		expect(context.unread).toBe(0);
	});

	it('stays when the selection goes after the user scrolled up', async () => {
		const { rerender, context } = await setup({ items: makeMessages(50) });
		getSelection()!.selectAllChildren(byId('m48')!);
		await frames();
		await rerender({ items: others(2) });
		await frames();
		await scrollTo(1000);
		await rerender({ items: others(3) });
		await frames();
		expect(context.unread).toBe(3);
		const place = viewport().scrollTop;
		getSelection()!.removeAllRanges();
		await frames(20);
		expect(viewport().scrollTop).toBe(place);
		expect(context.atBottom).toBe(false);
	});

	it('scrolls to a new message of the user while text is selected', async () => {
		const { rerender, context } = await setup({ items: makeMessages(50) });
		getSelection()!.selectAllChildren(byId('m48')!);
		await frames();
		await rerender({ items: makeMessages(51) });
		// The measure of the new row stops the smooth scroll here, thus the list arrives with the
		// jump that ends such a scroll after a second.
		await expect.poll(() => Math.abs(Math.round(bottomOf('m50'))), { timeout: 2000 }).toBe(0);
		expect(context.atBottom).toBe(true);
	});

	it('keeps the selected messages in the page', async () => {
		await setup({ items: makeMessages(300) });
		getSelection()!.selectAllChildren(byId('m299')!);
		await frames();
		await scrollTo(5000);
		expect(byId('m299')).not.toBeNull();
		expect(getSelection()!.toString()).toContain('Message 299');
	});
});

describe('MessageList and the keyboard of a phone', () => {
	const question = { id: 'q', from: 'user' as const, text: 'Question', height: 40 };
	const answer = (lines: number) => ({
		id: 'a',
		from: 'agent' as const,
		text: 'word\n'.repeat(lines).trim(),
		height: 0
	});

	it('follows the answer with anchor="start" when the list gets smaller', async () => {
		const list = makeMessages(50);
		const { rerender, context } = await setup({ items: list, anchor: 'start' });
		await rerender({ items: [...list, question] });
		await expect.poll(() => Math.abs(Math.round(topOf('q')))).toBe(0);
		await rerender({ items: [...list, question, answer(6)], streaming: true });
		await frames();
		// The keyboard opens: the answer does not fit below the question now.
		await rerender({ viewportHeight: 120 });
		await frames();
		expect(context.atBottom).toBe(true);
		expect(bottomOf('a')).toBeCloseTo(0, 0);
		// The answer grows, and the list still follows it.
		await rerender({ items: [...list, question, answer(9)], streaming: true });
		await frames();
		expect(bottomOf('a')).toBeCloseTo(0, 0);
		// The keyboard closes: the answer fits again, and the question goes back to the top.
		await rerender({ viewportHeight: 400 });
		await expect.poll(() => Math.abs(Math.round(topOf('q')))).toBe(0);
		expect(context.atBottom).toBe(true);
	});
});

/** The place of an element in a message, from the top of the viewport. */
const placeOf = (element: Element) =>
	element.getBoundingClientRect().top - viewport().getBoundingClientRect().top;

describe('MessageList and the reading place', () => {
	/** A message of 30 paragraphs, each with a long text that wraps. */
	async function inTallMessage(props: Record<string, unknown> = {}) {
		const messages = makeMessages(40);
		const view = await setup({ items: messages, ...props });
		const content = byId('m38')!.firstElementChild!;
		const paragraphs = Array.from({ length: 30 }, (_, index) => {
			const paragraph = document.createElement('p');
			paragraph.style.margin = '0 0 8px';
			paragraph.textContent = Array.from({ length: 40 }, (_, word) => `p${index}w${word}`).join(
				' '
			);
			return paragraph;
		});
		content.replaceChildren(...paragraphs);
		await frames(8);
		// The middle of the message is at the top of the viewport.
		viewport().scrollTop += placeOf(paragraphs[15]) + 30;
		await frames(8);
		return { ...view, content, paragraphs };
	}

	/** The first word of the line at the top of the viewport. */
	function wordAtTop(paragraph: HTMLElement) {
		const text = paragraph.firstChild as Text;
		const range = document.createRange();
		const top = viewport().getBoundingClientRect().top;
		for (const match of text.data.matchAll(/\S+/g)) {
			range.setStart(text, match.index);
			range.setEnd(text, match.index + 1);
			const rect = range.getBoundingClientRect();
			if (rect.bottom > top + 1) return { range: range.cloneRange(), top: rect.top - top };
		}
		throw new Error('The paragraph is above the viewport.');
	}

	it('keeps the line at the top when content grows above it in the same message', async () => {
		const { content, paragraphs } = await inTallMessage();
		const before = placeOf(paragraphs[15]);
		const image = document.createElement('div');
		image.style.height = '200px';
		content.prepend(image);
		await frames(8);
		expect(placeOf(paragraphs[15])).toBeCloseTo(before, 0);
		image.remove();
		await frames(8);
		expect(placeOf(paragraphs[15])).toBeCloseTo(before, 0);
	});

	it('keeps the line at the top when content grows below it in the same message', async () => {
		const { content, paragraphs } = await inTallMessage();
		const before = placeOf(paragraphs[15]);
		const block = document.createElement('div');
		block.style.height = '200px';
		content.append(block);
		await frames(8);
		expect(placeOf(paragraphs[15])).toBeCloseTo(before, 0);
	});

	it('keeps the line at the top when the width changes, as when a phone turns', async () => {
		const { paragraphs } = await inTallMessage();
		const word = wordAtTop(paragraphs[15]);
		const now = () =>
			word.range.getBoundingClientRect().top - viewport().getBoundingClientRect().top;
		for (const [width, height] of [
			[600, 250],
			[300, 400],
			[220, 400]
		]) {
			byId('root')!.style.width = `${width}px`;
			viewport().style.height = `${height}px`;
			await frames(8);
			// The word stays on the line at the top. The line can break at another word.
			expect(Math.abs(now() - word.top)).toBeLessThan(1);
		}
	});

	it('keeps the end of what you read when only the height changes', async () => {
		const { paragraphs } = await inTallMessage();
		const bottom = () =>
			viewport().getBoundingClientRect().bottom - paragraphs[17].getBoundingClientRect().top;
		const before = bottom();
		viewport().style.height = '250px';
		await frames(8);
		expect(bottom()).toBeCloseTo(before, 0);
	});

	it('arrives at a message with a smooth scroll while the list grows', async () => {
		const list = makeMessages(60);
		const { rerender, context } = await setup({ items: list, streaming: true });
		const grown = (lines: number) => ({
			items: [...list.slice(0, -1), { ...list[59], text: 'word\n'.repeat(lines) }]
		});
		for (let run = 0; run < 4; run++) {
			await scrollTo(100);
			const id = `m${50 - run}`;
			context.scrollToMessage(id);
			for (let token = 1; token <= 8; token++) {
				await rerender(grown(run * 8 + token));
				await frame();
			}
			await expect.poll(() => Math.abs(Math.round(topOf(id))), { timeout: 3000 }).toBe(0);
		}
	});
});
