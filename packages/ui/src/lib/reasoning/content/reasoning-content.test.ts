import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { cdp, server, userEvent } from 'vitest/browser';
import { createFinger, wait } from '../../test-utils/real-input.js';
import ReasoningTest, { type TestStep } from '../root/reasoning-test.svelte';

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

async function frames(count = 3) {
	for (let index = 0; index < count; index++) {
		await new Promise((resolve) => requestAnimationFrame(resolve));
	}
}

/** One token of a run: a few more words at the end of the text. */
function token() {
	byTestId('text')!.append(' word');
}

/** A content that streams, shows its end, and has 100 px of height. */
async function streamingContent(
	props: {
		threshold?: number;
		contentStyle?: string;
		steps?: TestStep[];
		text?: string;
		popover?: boolean;
	} = {}
) {
	const screen = await render(ReasoningTest, {
		defaultOpen: true,
		streaming: true,
		text: lines(30),
		contentStyle: SCROLLER,
		...props
	});
	const content = byTestId('content')!;
	await expect.poll(() => distance(content)).toBeLessThanOrEqual(1);
	await frames();
	return { screen, content };
}

/** The follow stopped: the position stays while new lines arrive, and the button is there. */
async function expectStopped(content: HTMLElement) {
	const top = content.scrollTop;
	byTestId('text')!.append('\nOne more line\nAnd one more');
	await frames();
	expect(content.scrollTop).toBe(top);
	expect(content.hasAttribute('data-at-bottom')).toBe(false);
	expect(byTestId('jump')).not.toBeNull();
}

async function expectFollowing(content: HTMLElement) {
	byTestId('text')!.append('\nOne more line\nAnd one more');
	await expect.poll(() => distance(content)).toBeLessThanOrEqual(1);
	expect(content.getAttribute('data-at-bottom')).toBe('true');
	expect(byTestId('jump')).toBeNull();
}

describe('Reasoning.Content follow', () => {
	it('stops on a slow scroll up, in steps smaller than the threshold', async () => {
		const { content } = await streamingContent();
		const start = content.scrollTop;

		for (let step = 0; step < 10; step++) {
			content.scrollTop -= 3;
			await frames(2);
			token();
			await frames(2);
		}

		expect(Math.abs(start - content.scrollTop - 30)).toBeLessThanOrEqual(1);
		await expectStopped(content);
	});

	it('stops on one small step up, and stays stopped when the next token adds no line', async () => {
		const { content } = await streamingContent();

		content.scrollTop -= 4;
		await frames();
		token();
		await frames();

		await expectStopped(content);
	});

	it.skipIf(server.browser !== 'chromium')('stops on small steps of the wheel', async () => {
		const { content } = await streamingContent();
		const start = content.scrollTop;
		const frame = window.frameElement?.getBoundingClientRect();
		const scale = frame ? frame.width / window.innerWidth : 1;
		const rect = content.getBoundingClientRect();
		const timer = setInterval(token, 50);

		try {
			for (let step = 0; step < 12; step++) {
				await cdp().send('Input.dispatchMouseEvent', {
					type: 'mouseWheel',
					x: (frame?.left ?? 0) + (rect.left + 20) * scale,
					y: (frame?.top ?? 0) + (rect.top + 20) * scale,
					deltaX: 0,
					deltaY: -4
				});
				await wait(40);
			}
			await wait(200);
		} finally {
			clearInterval(timer);
		}

		expect(start - content.scrollTop).toBeGreaterThan(30);
		await expectStopped(content);
	});

	it.skipIf(server.browser !== 'chromium')('stops on a slow finger', async () => {
		const { content } = await streamingContent();
		const start = content.scrollTop;
		const finger = createFinger();
		const timer = setInterval(token, 50);

		try {
			await finger.down(content);
			await finger.move(0, 60, 20);
			await finger.up();
			await wait(200);
		} finally {
			clearInterval(timer);
		}

		// The browser keeps the first pixels of a touch for itself.
		expect(start - content.scrollTop).toBeGreaterThan(30);
		await expectStopped(content);
	});

	it.each(['{ArrowUp}', '{PageUp}', '{Home}'])('stops on the key %s', async (key) => {
		// A threshold larger than one step of the key.
		const { content } = await streamingContent({ threshold: 2000 });
		const start = content.scrollTop;
		content.focus({ preventScroll: true });

		await userEvent.keyboard(key);
		await expect.poll(() => content.scrollTop).toBeLessThan(start);
		// The browser can scroll in steps.
		await wait(400);
		token();
		await frames();

		await expectStopped(content);
	});

	// Words at the end of a line, and words that start a line: the text below the view grows or not.
	const tokens = [
		['a word', ' word'],
		['a line', '\nword']
	];

	/**
	 * Waits for a new frame, and leaves it: the scroll of a user comes between two frames, and its
	 * event comes before the next layout.
	 */
	async function betweenFrames() {
		await frames(1);
		await wait(0);
	}

	// The follow moves the position between the steps: they count together.
	it.each(tokens)(
		'stops on a scroll up of 1 px at each frame, with %s at each frame',
		async (_, words) => {
			const { content } = await streamingContent();

			for (let step = 0; step < 6; step++) {
				await betweenFrames();
				content.scrollTop -= 1;
				byTestId('text')!.append(words);
			}
			await frames();

			await expectStopped(content);
		}
	);

	it.each(tokens)(
		'keeps the follow through a jitter of 1 px up and down, with %s at each step',
		async (_, words) => {
			const { content } = await streamingContent();

			for (let step = 0; step < 6; step++) {
				await betweenFrames();
				content.scrollTop -= 1;
				byTestId('text')!.append(words);
				await betweenFrames();
				content.scrollTop += 1;
				byTestId('text')!.append(words);
			}

			await expectFollowing(content);
		}
	);

	it('stops on a jump up that stays near the end, such as of the scrollbar', async () => {
		const { content } = await streamingContent({ threshold: 100 });

		content.scrollTop -= 60;
		await frames();

		await expectStopped(content);
	});

	it('starts again only when the user moves down to the end', async () => {
		const { content } = await streamingContent({ threshold: 40 });

		content.scrollTop -= 80;
		await frames();
		// Down, but not at the end yet.
		content.scrollTop += 10;
		await frames();
		await expectStopped(content);

		content.scrollTop = content.scrollHeight;
		await expect.poll(() => content.getAttribute('data-at-bottom')).toBe('true');
		await expectFollowing(content);
	});

	it('starts again on a press of the button, after a small step up', async () => {
		const { content } = await streamingContent();

		content.scrollTop -= 4;
		await expect.poll(() => byTestId('jump')).not.toBeNull();
		byTestId('jump')!.click();

		await expect.poll(() => content.getAttribute('data-at-bottom')).toBe('true');
		await expectFollowing(content);
	});

	it('keeps the follow through a smooth scroll to the end, while tokens arrive', async () => {
		const { content } = await streamingContent({
			contentStyle: `${SCROLLER}; scroll-behavior: smooth`
		});
		content.scrollTo({ top: 0, behavior: 'instant' });
		await expect.poll(() => byTestId('jump')).not.toBeNull();
		const timer = setInterval(token, 30);

		try {
			byTestId('jump')!.click();
			await wait(600);
		} finally {
			clearInterval(timer);
		}

		await expectFollowing(content);
	});

	// A smooth scroll that starts again at each token stays far behind the end.
	it('follows the new lines at once on a content with smooth scrolling', async () => {
		const { content } = await streamingContent({
			contentStyle: `${SCROLLER}; scroll-behavior: smooth`
		});
		let most = 0;

		for (let line = 0; line < 30; line++) {
			byTestId('text')!.append('\nOne more line');
			await frames(2);
			most = Math.max(most, distance(content));
		}

		expect(most).toBeLessThanOrEqual(1);
	});

	it('keeps the smooth scroll of the jump button, also while new text comes', async () => {
		const { content } = await streamingContent({
			text: lines(200),
			contentStyle: `${SCROLLER}; scroll-behavior: smooth`
		});
		content.scrollTo({ top: 0, behavior: 'instant' });
		await expect.poll(() => byTestId('jump')).not.toBeNull();
		const timer = setInterval(() => byTestId('text')!.append('\nOne more line'), 30);
		// Where each step of the scroll is: a jump with no smooth scroll has one, at the end.
		const steps: number[] = [];
		content.addEventListener('scroll', () => steps.push(distance(content)));

		try {
			byTestId('jump')!.click();
			await expect.poll(() => distance(content), { timeout: 4000 }).toBeLessThanOrEqual(40);
			expect(steps.some((left) => left > 100)).toBe(true);
		} finally {
			clearInterval(timer);
		}

		await expectFollowing(content);
	});

	/** A long text with smooth scrolling, and a press on the jump from its start: now on the way. */
	async function jumping() {
		const { screen, content } = await streamingContent({
			text: lines(200),
			contentStyle: `${SCROLLER}; scroll-behavior: smooth`
		});
		content.scrollTo({ top: 0, behavior: 'instant' });
		await expect.poll(() => byTestId('jump')).not.toBeNull();
		await frames();
		content.focus({ preventScroll: true });
		byTestId('jump')!.click();
		await expect.poll(() => content.scrollTop, { interval: 5 }).toBeGreaterThan(150);
		return { screen, content };
	}

	it('ends a smooth jump at the end of the text when the run ends on its way', async () => {
		const { screen, content } = await jumping();
		byTestId('text')!.append(`\n${lines(10)}`);

		await screen.rerender({ streaming: false });

		await expect.poll(() => distance(content), { timeout: 4000 }).toBeLessThanOrEqual(1);
		await wait(300);
		expect(content.getAttribute('data-at-bottom')).toBe('true');
		expect(byTestId('jump')).toBeNull();
	});

	it.each(['{PageUp}', '{ArrowUp}'])(
		'lets the key %s win over a smooth jump on its way',
		async (key) => {
			const { content } = await jumping();

			await userEvent.keyboard(key);
			// The browser can scroll in steps.
			await wait(600);

			await expectStopped(content);
		}
	);

	it('lets the wheel win over a smooth jump on its way', async () => {
		const { content } = await jumping();

		await userEvent.wheel(content, { delta: { y: -300 } });
		await wait(600);

		await expectStopped(content);
	});

	it('keeps the follow when the text gets shorter', async () => {
		const { screen, content } = await streamingContent();

		await screen.rerender({ text: lines(20) });
		await frames();

		await expectFollowing(content);
	});

	it('keeps the follow when the text gets shorter and grows before the scroll event', async () => {
		const { content } = await streamingContent();
		const text = byTestId('text')!;

		// In one task: the layout moves the position up, then new lines go below it.
		text.textContent = lines(10);
		void content.scrollTop;
		text.textContent = lines(20);
		await expect.poll(() => distance(content)).toBeLessThanOrEqual(1);
		await frames();

		await expectFollowing(content);
	});

	it('keeps the follow when new text comes between a shorter layout and its scroll event', async () => {
		const { content } = await streamingContent();
		const text = byTestId('text')!;
		const block = document.createElement('div');
		block.style.height = '300px';
		text.after(block);
		await expect.poll(() => distance(content)).toBeLessThanOrEqual(1);
		await frames();

		const more = document.createElement('div');
		more.style.whiteSpace = 'pre-line';
		block.after(more);
		await frames(5);

		// A capture listener runs first: the new lines, below the block, are there when the content
		// reads the event. They are taller than what the block loses.
		content.parentElement!.addEventListener(
			'scroll',
			() => {
				more.textContent = lines(20);
			},
			{ capture: true, once: true }
		);
		// A change of style, as of a step that closes: only the layout tells it.
		block.style.height = '100px';
		await expect.poll(() => more.textContent).not.toBe('');
		await frames(5);

		await expectFollowing(content);
	});

	it('keeps the follow when a block above closes while a block below grows', async () => {
		const { content } = await streamingContent();
		const text = byTestId('text')!;
		const above = document.createElement('div');
		above.style.height = '300px';
		const below = document.createElement('div');
		text.before(above);
		text.after(below);
		await expect.poll(() => distance(content)).toBeLessThanOrEqual(1);
		await frames(5);

		// The browser keeps the text in view: it moves the position up (scroll anchoring).
		above.style.height = '100px';
		below.style.height = '300px';
		await frames(5);

		await expectFollowing(content);
	});

	// The read of the position in the scroll event makes the layout: the browser anchors there, and
	// that comes before the observer of the size.
	it('keeps the follow when a block above closes and new text comes before a scroll event', async () => {
		const { content } = await streamingContent();
		const text = byTestId('text')!;
		const above = document.createElement('div');
		above.style.height = '300px';
		const below = document.createElement('div');
		text.before(above);
		text.after(below);
		await expect.poll(() => distance(content)).toBeLessThanOrEqual(1);
		await frames(5);

		// The scroll event of the follow. A capture listener runs before the one of the content.
		content.parentElement!.addEventListener(
			'scroll',
			() => {
				above.style.height = '200px';
				below.style.height = '300px';
			},
			{ capture: true, once: true }
		);
		text.append('\nOne more line');
		await expect.poll(() => above.style.height).toBe('200px');
		await frames(5);

		await expectFollowing(content);
	});

	it('keeps the follow when the content gets taller, such as when a phone turns', async () => {
		// The height comes from a variable: the panel writes the `style` attribute itself.
		const { content } = await streamingContent({
			contentStyle: 'height: var(--height, 100px); overflow-y: auto'
		});
		const parent = content.parentElement!;

		parent.style.setProperty('--height', '200px');
		parent.addEventListener('scroll', () => byTestId('text')!.append('\nOne more line'), {
			capture: true,
			once: true
		});
		await frames(5);
		expect(content.clientHeight).toBe(200);
		await expectFollowing(content);

		parent.style.setProperty('--height', '60px');
		await frames();
		await expectFollowing(content);
	});

	it('stops on one step up while the content still eases to its height', async () => {
		const { content } = await streamingContent();

		// Halfway through the ease of an open: the content is taller than at the last read, its text is
		// the same. The step comes in the same frame, thus one scroll event tells both moves.
		const ease = content.animate([{ height: '100px' }, { height: '200px' }], 1000);
		ease.pause();
		ease.currentTime = 500;
		content.scrollTop -= 40;
		await frames();

		expect(content.getAttribute('data-at-bottom')).toBeNull();
		expect(byTestId('jump')).not.toBeNull();
		await expectStopped(content);
	});

	it('keeps the follow when the text gets shorter and grows less before the scroll event', async () => {
		const { content } = await streamingContent();
		const text = byTestId('text')!;
		const block = document.createElement('div');
		block.style.height = '300px';
		const more = document.createElement('div');
		more.style.whiteSpace = 'pre-line';
		text.after(block, more);
		await expect.poll(() => distance(content)).toBeLessThanOrEqual(1);
		await frames(5);

		// Between two frames, thus the scroll event comes before the observer of the size. In one task:
		// the layout moves the position up, then fewer lines than the block lost go below it.
		await wait(50);
		block.style.height = '100px';
		void content.scrollTop;
		more.textContent = lines(3);
		await frames(5);

		await expectFollowing(content);
	});

	it('keeps the follow when the content gets taller and the text grows more before the scroll event', async () => {
		const { content } = await streamingContent({
			contentStyle: 'height: var(--height, 100px); overflow-y: auto'
		});
		await frames(5);

		// Between two frames. In one task: the taller content moves the position up a little, then the
		// text grows by more than that, thus the end of the scroll is lower than before.
		await wait(50);
		content.parentElement!.style.setProperty('--height', '110px');
		void content.scrollTop;
		byTestId('text')!.append('\n' + lines(5));
		await frames(5);

		await expectFollowing(content);
	});

	it('keeps the finished content at the bottom for a step up inside the threshold', async () => {
		const { screen, content } = await streamingContent();
		await screen.rerender({ streaming: false });

		content.scrollTop -= 4;
		await frames();

		expect(content.getAttribute('data-at-bottom')).toBe('true');
		expect(byTestId('jump')).toBeNull();
	});
});

describe('Reasoning.Content', () => {
	it('is not a live region, and takes the focus for the keyboard scroll', async () => {
		await render(ReasoningTest, { defaultOpen: true, streaming: true, text: 'Some text' });
		const content = byTestId('content')!;
		expect(content.hasAttribute('aria-live')).toBe(false);
		expect(content.closest('[aria-live]')).toBeNull();
		expect(content.hasAttribute('aria-busy')).toBe(false);
		expect(content.tabIndex).toBe(0);
		expect(content.getAttribute('data-reasoning-content')).toBe('true');
	});

	it('keeps the closed content in the DOM, hidden and inert', async () => {
		await render(ReasoningTest, { text: 'Hidden text' });
		const content = byTestId('content')!;
		expect(content.hidden).toBe(true);
		expect(content.inert).toBe(true);
		expect(content.textContent).toContain('Hidden text');
	});

	it('closes with no frame more when nothing moves', async () => {
		await render(ReasoningTest, { defaultOpen: true, text: 'Some text' });
		const content = byTestId('content')!;
		expect(content.getBoundingClientRect().height).toBeGreaterThan(0);
		byTestId('trigger')!.click();
		await new Promise((resolve) => requestAnimationFrame(resolve));
		expect(content.getBoundingClientRect().height).toBe(0);
	});

	it('follows the new text to the end while the run streams', async () => {
		const screen = await render(ReasoningTest, {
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
		const screen = await render(ReasoningTest, {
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
		const screen = await render(ReasoningTest, {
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
			const screen = await render(ReasoningTest, { defaultOpen: true, streaming: true });
			const before = disconnect.mock.calls.length;
			await screen.rerender({ mounted: false });
			expect(disconnect.mock.calls.length).toBeGreaterThan(before);
		} finally {
			disconnect.mockRestore();
		}
	});
});

describe('Reasoning.Content, a press on a disclosure while the run streams', () => {
	const steps = [
		{ id: 'a', label: 'Search', detail: 'detail '.repeat(100) },
		{ id: 'b', label: 'Read', detail: 'detail '.repeat(100) }
	];

	// Without the scroll anchoring of the browser, as in Safari before it had it.
	const contentStyle = 'height: 200px; overflow-y: auto; overflow-anchor: none';

	async function atTheEnd() {
		const screen = await streamingContent({ contentStyle, steps });
		const content = screen.content;
		const trigger = byTestId('step-trigger-b')!;
		const top = () => trigger.getBoundingClientRect().top - content.getBoundingClientRect().top;
		return { ...screen, trigger, top };
	}

	it('keeps the pressed row in its place while new text comes', async () => {
		const { content, trigger, top } = await atTheEnd();
		const before = top();

		trigger.click();
		await frames();
		token();
		byTestId('text')!.append('\nOne more line');
		await frames();

		expect(Math.abs(top() - before)).toBeLessThan(1);

		// The panel did its change: the follow stopped, and the row stays.
		await expect.poll(() => byTestId('jump')).not.toBeNull();
		expect(content.hasAttribute('data-at-bottom')).toBe(false);
		byTestId('text')!.append('\nAnd one more');
		await frames();
		expect(Math.abs(top() - before)).toBeLessThan(1);
	});

	it('keeps the row of a press of the keyboard', async () => {
		const { trigger, top } = await atTheEnd();
		trigger.focus({ preventScroll: true });
		const before = top();

		await userEvent.keyboard('{Enter}');
		await frames();
		token();
		await frames();

		expect(Math.abs(top() - before)).toBeLessThan(1);
	});

	it('follows again with the jump button after a step opened', async () => {
		const { content, trigger } = await atTheEnd();
		trigger.click();
		await expect.poll(() => byTestId('jump')).not.toBeNull();

		byTestId('jump')!.click();

		await expectFollowing(content);
	});

	it('follows again after a step that opened and closed at once', async () => {
		const { content, trigger } = await atTheEnd();
		trigger.click();
		await frames();
		trigger.click();
		await wait(600);

		await expectFollowing(content);
	});

	it.each(['a pointer', 'the keyboard'])(
		'follows again after a step that closed before it settled, with new text, by %s',
		async (input) => {
			const { content, trigger } = await atTheEnd();
			const below = document.createElement('div');
			below.style.whiteSpace = 'pre-line';
			byTestId('steps')!.after(below);
			await frames();
			trigger.focus({ preventScroll: true });
			const press = () =>
				input === 'the keyboard' ? userEvent.keyboard('{Enter}') : userEvent.click(trigger);

			await press();
			await frames();
			// New lines under the steps: the follow waits, thus they stay out of view.
			below.textContent = 'One more line\nAnd one more';
			await frames();
			await press();
			expect(trigger.getAttribute('aria-expanded')).toBe('false');
			await wait(700);

			await expectFollowing(content);
		}
	);

	it('follows again when the user closes the step after the follow stopped', async () => {
		const { content, trigger } = await atTheEnd();
		trigger.click();
		await expect.poll(() => byTestId('jump')).not.toBeNull();
		trigger.click();
		await wait(600);

		await expectFollowing(content);
	});

	it('keeps the follow on a press that closes a step at the end', async () => {
		const { content, trigger } = await atTheEnd();
		trigger.click();
		await expect.poll(() => byTestId('jump')).not.toBeNull();
		byTestId('jump')!.click();
		await frames();

		trigger.click();
		await wait(600);

		await expectFollowing(content);
	});

	const short = [
		{ id: 'a', label: 'Search', detail: 'Three results.' },
		{ id: 'b', label: 'Read', detail: 'One page.' }
	];
	const later = Array.from({ length: 12 }, (_, index) => ({ id: `c${index}`, label: 'Write' }));

	/** A box that still has room for the part that a press opens: nothing goes below the view. */
	async function openedInView(anchoring = 'none') {
		const { screen, content } = await streamingContent({
			contentStyle: `max-height: 300px; overflow-y: auto; overflow-anchor: ${anchoring}`,
			text: lines(3),
			steps: short
		});
		const trigger = byTestId('step-trigger-b')!;
		const top = () => trigger.getBoundingClientRect().top - content.getBoundingClientRect().top;
		trigger.click();
		await wait(600);
		return { screen, content, trigger, top };
	}

	it.each(['none', 'auto'])(
		'stops the follow also when the opened part fits (scroll anchoring: %s)',
		async (anchoring) => {
			const { screen, content, top } = await openedInView(anchoring);
			const before = top();
			expect(byTestId('jump')).toBeNull();
			expect(content.getAttribute('data-at-bottom')).toBe('true');

			// One more step that still fits: nothing is hidden, thus there is no button.
			await screen.rerender({ steps: [...short, later[0]] });
			await frames();
			expect(byTestId('jump')).toBeNull();

			await screen.rerender({ steps: [...short, ...later] });
			await expect.poll(() => byTestId('jump')).not.toBeNull();
			expect(content.hasAttribute('data-at-bottom')).toBe(false);
			expect(Math.abs(top() - before)).toBeLessThan(1);

			// Text above the row grows: the row stays, and the follow does not start.
			byTestId('text')!.append('\nOne more line\nAnd one more');
			await frames();
			expect(Math.abs(top() - before)).toBeLessThan(1);
			expect(content.hasAttribute('data-at-bottom')).toBe(false);
		}
	);

	it('follows again when the user scrolls down to the end after a step opened', async () => {
		const { screen, content } = await openedInView();
		await screen.rerender({ steps: [...short, ...later] });
		await expect.poll(() => byTestId('jump')).not.toBeNull();

		content.scrollTop = content.scrollHeight;
		await expect.poll(() => content.getAttribute('data-at-bottom')).toBe('true');

		await expectFollowing(content);
	});

	it('follows again when the user closes a step with the end in view', async () => {
		const { screen, content, trigger } = await openedInView();
		trigger.click();
		await wait(600);

		await screen.rerender({ steps: [...short, ...later] });

		await expectFollowing(content);
	});

	// A popup has no room in the flow of the content: the height of the text does not change.
	it('keeps the follow through a popover that opens and closes', async () => {
		const { content } = await streamingContent({ contentStyle, popover: true });
		const below = document.createElement('div');
		below.style.whiteSpace = 'pre-line';
		byTestId('steps')!.before(below);
		await frames();

		await userEvent.click(byTestId('popover-trigger')!);
		await expect.poll(() => byTestId('popover')).not.toBeNull();
		below.textContent = lines(20);
		await frames();
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => byTestId('popover')).toBeNull();
		await wait(600);

		await expectFollowing(content);
	});

	/** An element after the steps, and a box under it that new lines go into. */
	async function pressable(content: HTMLElement, element: HTMLElement) {
		const below = document.createElement('div');
		below.style.whiteSpace = 'pre-line';
		byTestId('steps')!.after(element, below);
		await expect.poll(() => distance(content)).toBeLessThanOrEqual(1);
		await frames();
		return async () => {
			await userEvent.click(element);
			below.textContent = lines(20);
			await wait(600);
		};
	}

	it('keeps the follow on a press on text inside a part that is open around the content', async () => {
		const { screen, content } = await atTheEnd();
		screen.container.setAttribute('aria-expanded', 'true');
		const text = document.createElement('p');
		text.textContent = 'Plain text';

		await (
			await pressable(content, text)
		)();

		await expectFollowing(content);
	});

	it('keeps the follow on a press on text inside an open part of the content', async () => {
		const { content } = await atTheEnd();
		const part = document.createElement('div');
		part.setAttribute('aria-expanded', 'true');
		part.textContent = 'Plain text';

		await (
			await pressable(content, part)
		)();

		await expectFollowing(content);
	});

	// A custom popup with no `aria-haspopup`: what it opens is not in the content.
	it('keeps the follow on a press that opens a part outside the content', async () => {
		const { screen, content } = await atTheEnd();
		const panel = document.createElement('div');
		panel.id = 'outside';
		screen.container.append(panel);
		const button = document.createElement('button');
		button.textContent = 'More';
		button.setAttribute('aria-expanded', 'false');
		button.addEventListener('click', () => {
			button.setAttribute('aria-expanded', 'true');
			button.setAttribute('aria-controls', panel.id);
		});

		await (
			await pressable(content, button)
		)();

		await expectFollowing(content);
	});

	it('does not jump to the end when a finger starts to scroll the open step', async () => {
		const { content, trigger, top } = await atTheEnd();
		const before = top();
		trigger.click();
		await frames();
		content.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }));
		token();
		await frames();

		expect(Math.abs(top() - before)).toBeLessThan(1);
	});
});
