import { render } from 'vitest-browser-svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, server, userEvent } from 'vitest/browser';
import MessageListTest, { makeMessages } from '../root/message-list-test.svelte';
import MessageListViewport from './message-list-viewport.svelte';

const frames = async (count = 4) => {
	for (let i = 0; i < count; i++) await new Promise((r) => requestAnimationFrame(r));
};
const byId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const viewport = () => byId('viewport')!;
const items = () => document.querySelectorAll('[data-message-list-item]');
const rect = (element: HTMLElement) => element.getBoundingClientRect();
const scrollTo = async (distance: number) => {
	viewport().scrollTop = -distance;
	await frames();
};
const announced = () => document.querySelector('[data-live-announcer]')?.textContent ?? '';
const later = (time: number) => new Promise((resolve) => setTimeout(resolve, time));

afterEach(() => document.querySelector('[data-live-announcer]')?.replaceChildren());

describe('MessageList.Viewport', () => {
	it('is a feed with a tab stop, and it is not a live region', async () => {
		await render(MessageListTest, { items: makeMessages(5) });
		expect(viewport().getAttribute('role')).toBe('feed');
		expect(viewport().tabIndex).toBe(0);
		expect(viewport().hasAttribute('aria-live')).toBe(false);
		expect(viewport().getAttribute('aria-label')).toBe('Conversation');
	});

	it('keeps all the messages in the page with virtualized={false}', async () => {
		await render(MessageListTest, { items: makeMessages(150), virtualized: false });
		await frames();
		expect(items().length).toBe(150);
	});

	it('takes the overscan', async () => {
		const { rerender } = await render(MessageListTest, { items: makeMessages(200), overscan: 0 });
		await frames();
		const few = items().length;
		await rerender({ overscan: 3000 });
		await scrollTo(4000);
		expect(items().length).toBeGreaterThan(few * 3);
	});

	it('takes the key of another field', async () => {
		await render(MessageListTest, {
			items: makeMessages(5).map((message) => ({ ...message, id: 'same', text: message.id })),
			getItemKey: (message) => message.text
		});
		expect(items().length).toBe(5);
	});

	it('shows the header before the oldest message', async () => {
		await render(MessageListTest, { items: makeMessages(100), withHeader: true });
		await scrollTo(1e6);
		await scrollTo(1e6);
		expect(rect(byId('m0')!).top).toBeCloseTo(rect(byId('header')!).bottom, 0);
		expect(rect(byId('header')!).top).toBeCloseTo(rect(viewport()).top, 0);
	});

	it('gets data-streaming, and calls the handlers of the consumer', async () => {
		const onkeydown = vi.fn();
		const onfocusin = vi.fn();
		await render(MessageListTest, {
			items: makeMessages(3),
			streaming: true,
			onkeydown,
			onfocusin
		});
		expect(viewport().dataset.streaming).toBe('true');
		viewport().focus();
		viewport().dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
		expect(onkeydown).toHaveBeenCalledTimes(1);
		expect(onfocusin).toHaveBeenCalledTimes(1);
	});

	it('works from right to left', async () => {
		document.documentElement.dir = 'rtl';
		try {
			await render(MessageListTest, { items: makeMessages(100) });
			await frames();
			await scrollTo(500);
			expect(viewport().hasAttribute('data-at-bottom')).toBe(false);
			expect(items().length).toBeGreaterThan(3);
		} finally {
			document.documentElement.dir = '';
		}
	});

	it('must be in a root', async () => {
		await expect(
			render(MessageListViewport, { items: [], children: (() => {}) as never })
		).rejects.toThrow('MessageList.Viewport must be used within MessageList.Root.');
	});
});

describe('MessageList.Viewport onReachStart', () => {
	it('asks near the start, and one time for each load', async () => {
		let resolve = () => {};
		const onReachStart = vi.fn(() => new Promise<void>((done) => (resolve = done)));
		const { rerender } = await render(MessageListTest, { items: makeMessages(60), onReachStart });
		await frames();
		expect(onReachStart).not.toHaveBeenCalled();
		await scrollTo(1e6);
		await scrollTo(1e6);
		await scrollTo(viewport().scrollHeight - 600);
		expect(onReachStart).toHaveBeenCalledTimes(1);
		await rerender({ items: makeMessages(160, -100) });
		resolve();
		await frames();
		expect(onReachStart).toHaveBeenCalledTimes(1);
		await scrollTo(1e6);
		expect(onReachStart).toHaveBeenCalledTimes(2);
	});

	it('does not ask again when a message goes away while the older ones load', async () => {
		const onReachStart = vi.fn(() => new Promise<void>(() => {}));
		const list = makeMessages(50);
		const { rerender } = await render(MessageListTest, { items: list, onReachStart });
		viewport().scrollTop = -100000;
		await expect.poll(() => onReachStart.mock.calls.length).toBe(1);
		await rerender({ items: list.filter((message) => message.id !== 'm20') });
		await frames();
		expect(onReachStart).toHaveBeenCalledTimes(1);
		// The older messages come: the next one can be asked for.
		await rerender({ items: [...makeMessages(3, -3), ...list] });
		await expect.poll(() => onReachStart.mock.calls.length).toBe(2);
	});

	it('does not take the end of an older load for the end of the next one', async () => {
		const ends: (() => void)[] = [];
		const onReachStart = vi.fn(() => new Promise<void>((done) => ends.push(done)));
		const { rerender } = await render(MessageListTest, { items: makeMessages(2), onReachStart });
		await frames();
		expect(onReachStart).toHaveBeenCalledTimes(1);
		// Too few messages: the list asks again before the promise of the first load ends.
		await rerender({ items: makeMessages(4, -2) });
		await frames();
		expect(onReachStart).toHaveBeenCalledTimes(2);
		ends[0]();
		await frames();
		await rerender({ viewportHeight: 401 });
		await frames();
		expect(onReachStart).toHaveBeenCalledTimes(2);
	});

	// The WebKit build of the tests has no `overscroll-behavior` on Windows.
	const contains = CSS.supports('overscroll-behavior', 'contain');
	it.runIf(contains)('contains the scroll only while older messages load', async () => {
		let resolve = () => {};
		const onReachStart = () => new Promise<void>((done) => (resolve = done));
		const { rerender } = await render(MessageListTest, { items: makeMessages(60), onReachStart });
		const behavior = () => getComputedStyle(viewport()).overscrollBehaviorY;
		await frames();
		expect(behavior()).toBe('auto');
		await scrollTo(1e6);
		await scrollTo(1e6);
		expect(behavior()).toBe('contain');
		await rerender({ items: makeMessages(160, -100) });
		resolve();
		await frames();
		expect(behavior()).toBe('auto');
		// No more messages: the consumer removes the handler during a load.
		await scrollTo(1e6);
		await scrollTo(1e6);
		expect(behavior()).toBe('contain');
		await rerender({ onReachStart: undefined });
		expect(behavior()).toBe('auto');
	});

	it('goes with the wheel through each load, up to the oldest message', async () => {
		let first = 0;
		let loads = 0;
		const jumps: number[] = [];
		const load = async () => {
			await later(150);
			const visible = document.querySelectorAll<HTMLElement>('[data-message-list-item]');
			const anchor = [...visible].find((item) => rect(item).bottom > rect(viewport()).top)!;
			const top = () => rect(byId(anchor.dataset.testid!)!).top;
			const before = top();
			first -= 40;
			const done = ++loads === 3;
			await view.rerender({
				items: makeMessages(60 - first, first),
				onReachStart: done ? undefined : load
			});
			jumps.push(Math.abs(top() - before));
		};
		const view = await render(MessageListTest, { items: makeMessages(60), onReachStart: load });
		await frames();
		const list = page.elementLocator(viewport());
		const start = () => viewport().clientHeight - viewport().scrollHeight;
		for (let i = 0; i < 120 && (loads < 3 || viewport().scrollTop > start() + 1); i++) {
			await list.wheel({ delta: { y: -600 } });
			await later(50);
		}
		expect(loads).toBe(3);
		expect(Math.max(...jumps)).toBeLessThan(1);
		expect(rect(byId('m-120')!).top).toBeCloseTo(rect(viewport()).top, 0);
	});

	// The wheel of the tests does not follow `overscroll-behavior` in Firefox.
	it.runIf(server.browser === 'chromium')('keeps the wheel while older messages load', async () => {
		// The space makes a page that scrolls, with the list in the middle of it.
		document.body.style.padding = '1000px 0';
		try {
			let resolve = () => {};
			const onReachStart = vi.fn(() => new Promise<void>((done) => (resolve = done)));
			const { rerender } = await render(MessageListTest, { items: makeMessages(60), onReachStart });
			await frames();
			viewport().scrollIntoView({ block: 'center' });
			const pageY = scrollY;
			expect(pageY).toBeGreaterThan(400);
			const list = page.elementLocator(viewport());
			const wheel = async (y: number, times = 1) => {
				await list.wheel({ delta: { y }, times });
				await later(200);
			};
			const start = () => viewport().clientHeight - viewport().scrollHeight;

			for (let i = 0; i < 40 && viewport().scrollTop > start() + 1; i++) await wheel(-600);
			expect(viewport().scrollTop).toBeCloseTo(start(), 0);
			expect(onReachStart).toHaveBeenCalledTimes(1);
			await wheel(-300, 3);
			expect(scrollY).toBe(pageY);

			// The messages come, and the wheel goes on from the same place.
			const top = () => rect(byId('m0')!).top;
			const before = top();
			await rerender({ items: makeMessages(160, -100) });
			resolve();
			await frames();
			expect(top()).toBeCloseTo(before, 0);
			const place = viewport().scrollTop;
			await wheel(-300);
			expect(viewport().scrollTop).toBeLessThan(place - 200);
			expect(scrollY).toBe(pageY);

			// At the end, with no load, the page scrolls as usual.
			viewport().scrollTop = 0;
			await wheel(300);
			expect(scrollY).toBeGreaterThan(pageY);
		} finally {
			document.body.style.padding = '';
			window.scrollTo(0, 0);
		}
	});

	it('asks at once when the messages do not fill the viewport', async () => {
		const onReachStart = vi.fn();
		await render(MessageListTest, { items: makeMessages(2), onReachStart });
		await frames();
		expect(onReachStart).toHaveBeenCalledTimes(1);
	});
});

describe('MessageList.Viewport keyboard', () => {
	it('moves between messages with PageUp, PageDown, Home and End', async () => {
		await render(MessageListTest, { items: makeMessages(200) });
		await frames();
		viewport().focus();
		await userEvent.keyboard('{PageUp}');
		await frames();
		expect(document.activeElement).toBe(byId('m199'));
		expect(byId('m199')!.dataset.focusVisible).toBe('true');
		await userEvent.keyboard('{PageUp}{PageUp}');
		await frames();
		expect(document.activeElement).toBe(byId('m197'));
		await userEvent.keyboard('{PageDown}');
		await frames();
		expect(document.activeElement).toBe(byId('m198'));
		await userEvent.keyboard('{Home}');
		await frames(8);
		expect(document.activeElement).toBe(byId('m0'));
		expect(rect(byId('m0')!).top).toBeCloseTo(rect(viewport()).top, 0);
		await userEvent.keyboard('{End}');
		await frames(8);
		expect(document.activeElement).toBe(byId('m199'));
		expect(rect(byId('m199')!).bottom).toBeCloseTo(rect(viewport()).bottom, 0);
	});

	it('goes over many messages, and each one with the focus is in view', async () => {
		await render(MessageListTest, { items: makeMessages(200) });
		await frames();
		viewport().focus();
		for (let i = 0; i < 25; i++) {
			await userEvent.keyboard('{PageUp}');
			await frames(2);
			const item = byId(`m${199 - i}`)!;
			expect(document.activeElement).toBe(item);
			expect(rect(item).top).toBeGreaterThan(rect(viewport()).top - 1);
			expect(rect(item).bottom).toBeLessThan(rect(viewport()).bottom + 1);
		}
	});

	it('keeps the message with the focus in the page', async () => {
		await render(MessageListTest, { items: makeMessages(300) });
		await frames();
		byId('m299')!.focus();
		await scrollTo(8000);
		expect(document.activeElement).toBe(byId('m299'));
		viewport().focus();
		await scrollTo(12_000);
		expect(byId('m299')).toBeNull();
	});

	it('gives the focus of a message that goes away to the next one', async () => {
		const list = makeMessages(60);
		const { rerender } = await render(MessageListTest, { items: list });
		await frames();
		const focused = () => document.activeElement?.getAttribute('data-testid');
		byId('m57')!.focus();
		await rerender({ items: list.filter((message) => message.id !== 'm57') });
		await expect.poll(focused).toBe('m58');
		// Another id is the same message.
		await rerender({ items: [...list.slice(0, 57), { ...list[58], id: 'server' }, list[59]] });
		await expect.poll(focused).toBe('server');
		await rerender({ items: list.slice(0, 57) });
		await expect.poll(focused).toBe('m56');
		// Another conversation, and the focus that the app gave to another element.
		await rerender({ items: makeMessages(40, 1000) });
		await expect.poll(focused).toBe('viewport');
		byId('m1038')!.focus();
		byId('viewport')!.focus();
		await rerender({ items: makeMessages(38, 1000) });
		await frames();
		expect(focused()).toBe('viewport');
		byId('m1037')!.focus();
		byId('m1037')!.blur();
		await rerender({ items: makeMessages(37, 1000) });
		await frames();
		expect(document.activeElement).toBe(document.body);
	});

	it('leaves the keys with a modifier to the browser', async () => {
		await render(MessageListTest, { items: makeMessages(50) });
		await frames();
		viewport().focus();
		await userEvent.keyboard('{Shift>}{PageUp}{/Shift}');
		expect(document.activeElement).toBe(viewport());
	});
});

describe('MessageList.Viewport announcements', () => {
	it('reads an answer one time, when it is complete', async () => {
		const list = makeMessages(10);
		const { rerender } = await render(MessageListTest, { items: list });
		await later(150);
		expect(announced()).toBe('');
		const answer = { id: 'a', from: 'agent' as const, text: 'One' };
		await rerender({ items: [...list, answer], streaming: true });
		await rerender({ items: [...list, { ...answer, text: 'One two' }] });
		await later(150);
		expect(announced()).toBe('');
		await rerender({ items: [...list, { ...answer, text: 'One two three' }], streaming: false });
		await expect.poll(announced).toBe('One two three');
	});

	it('does not read the messages of the user, and takes the text of the consumer', async () => {
		const list = makeMessages(10);
		const question = { id: 'q', from: 'user' as const, text: 'Question' };
		const { rerender } = await render(MessageListTest, {
			items: list,
			getAnnouncement: (message) => `Answer: ${message.text}`
		});
		await frames();
		await rerender({ items: [...list, question] });
		await later(150);
		expect(announced()).toBe('');
		await rerender({ items: [...list, question, { id: 'a', from: 'agent', text: 'Yes' }] });
		await expect.poll(announced).toBe('Answer: Yes');
	});

	it('does not read older messages', async () => {
		const { rerender } = await render(MessageListTest, { items: makeMessages(10) });
		await frames();
		await rerender({ items: makeMessages(30, -20) });
		await later(150);
		expect(announced()).toBe('');
	});
});
