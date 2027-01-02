import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { cdp, server, userEvent } from 'vitest/browser';
import CarouselNestedTest from '../root/carousel-nested-test.svelte';
import CarouselTest from '../root/carousel-test.svelte';
import {
	arrive,
	atRest,
	byTestId,
	current,
	dragBy,
	expectAt,
	flick,
	newLog,
	nextFrame,
	pointer,
	release,
	slide,
	startOf,
	viewport
} from '../../test-utils/carousel.js';

beforeEach(async () => {
	await userEvent.hover(document.body, { position: { x: 1, y: 1 } }).catch(() => {});
});

describe('Carousel.Viewport, dragged with a mouse', () => {
	it('moves the slides with the pointer, and stops at the closest one', async () => {
		const log = newLog();
		await render(CarouselTest, { log });
		await atRest();
		let at = await dragBy(-100);
		expect(viewport().scrollLeft).toBeCloseTo(100, -0.5);
		expect(byTestId('root').dataset.dragging).toBe('true');
		await release(at);
		await expectAt('s0');
		expect(log.changes).toEqual([]);

		at = await dragBy(-200);
		// The change comes on the way, and the end of it at rest.
		expect(log.changes).toEqual([[1, 'drag']]);
		expect(log.ends).toEqual([]);
		await release(at);
		await expectAt('s1');
		await atRest();
		expect(log.ends).toEqual([1]);
		expect(byTestId('root').hasAttribute('data-dragging')).toBe(false);
	});

	it('ends the drag when the button went up out of the window', async () => {
		await render(CarouselTest, {});
		await atRest();
		// Before the drag starts, then in it.
		pointer('pointerdown', { x: 150 });
		pointer('pointermove', { x: 50, buttons: 0 });
		pointer('pointermove', { x: 20 });
		expect(viewport().scrollLeft).toBe(0);
		await dragBy(-200);
		await new Promise((resolve) => setTimeout(resolve, 130));
		pointer('pointermove', { x: 150, buttons: 0 });
		await expect.poll(() => byTestId('root').dataset.dragging).toBeUndefined();
		await expectAt('s1');
	});

	it('keeps the slides on the pointer when the browser scrolls during a drag', async () => {
		await render(CarouselTest, {});
		await atRest();
		const at = await dragBy(-120);
		// Firefox does this when the mouse is past the edge.
		viewport().scrollLeft = 20;
		await expect.poll(() => Math.abs(viewport().scrollLeft - 120)).toBeLessThan(1);
		await release(at);
		await expectAt('s0');
	});

	it('selects no text during a drag, and gives no new style to the slides', async () => {
		await render(CarouselTest, {});
		await atRest();
		const selection = () =>
			slide('s0').dispatchEvent(new Event('selectstart', { bubbles: true, cancelable: true }));
		expect(selection()).toBe(true);
		const at = await dragBy(-120);
		expect(selection()).toBe(false);
		expect(getComputedStyle(slide('s0')).userSelect).not.toBe('none');
		await release(at);
		expect(selection()).toBe(true);
	});

	it.each(['zoom:2', 'transform:scale(2);transform-origin:0 0'])(
		'keeps the slides on the pointer in a page with %s',
		async (css) => {
			await render(CarouselTest, { css: `[data-testid="root"]{${css}}` });
			await atRest();
			const start = startOf('s0');
			const at = await dragBy(-120);
			expect(Math.abs(startOf('s0') - start + 120)).toBeLessThan(3);
			await release(at);
			await expectAt('s0');
		}
	);

	it('goes to the next slide after a short flick', async () => {
		await render(CarouselTest, {});
		await atRest();
		// 60px, which is far from the half of a slide.
		flick(-60);
		await expectAt('s1');
		await atRest();
		flick(60);
		await expectAt('s0');
	});

	it('goes over more than one slide after a fast flick', async () => {
		await render(CarouselTest, { slides: 12, slidesPerView: 3 });
		await atRest();
		flick(-140);
		await atRest();
		expect(Number(slide(current()!).dataset.index)).toBeGreaterThan(2);
	});

	it.each([
		['one slide', {}],
		['one slide and a half', { slidesPerView: 1.5 }],
		['a loop', { loop: true }],
		['a virtual list', { virtual: true, slides: 30 }]
	])('goes to the next slide only after a hard flick, with %s in view', async (_, props) => {
		await render(CarouselTest, { slides: 8, ...props });
		await atRest();
		flick(-140);
		await expectAt('s1');
		flick(-140);
		await expectAt('s2');
		flick(140);
		await expectAt('s1');
	});

	it('tells the browser where a swipe must stop', async () => {
		// Without the last one, which is the end when there is no loop.
		const stops = () =>
			new Set(
				[...viewport().children]
					.filter((element) => getComputedStyle(element).scrollSnapAlign !== 'none')
					.slice(0, -1)
					.map((element) => getComputedStyle(element).scrollSnapStop)
			);
		const screen = await render(CarouselTest, { slides: 12 });
		await atRest();
		for (const loop of [false, true]) {
			await screen.rerender({ loop, slidesPerView: 1.2 });
			await atRest();
			expect(stops()).toEqual(new Set(['always']));
			await screen.rerender({ slidesPerView: 3 });
			await atRest();
			expect(stops()).toEqual(new Set(['normal']));
		}
	});

	it('stays where the movement ends without snap', async () => {
		const log = newLog();
		await render(CarouselTest, { log, snap: false });
		await atRest();
		await release(await dragBy(-130));
		await nextFrame();
		await expect.poll(() => viewport().scrollLeft).toBeCloseTo(130, -0.5);
		flick(-60);
		await expect.poll(() => viewport().scrollLeft).toBeGreaterThan(230);
	});

	it('takes the slides in a movement, from where they are', async () => {
		const log = newLog();
		await render(CarouselTest, { log });
		await atRest();
		byTestId('next').click();
		await expect.poll(() => viewport().scrollLeft).toBeGreaterThan(60);
		const box = viewport().getBoundingClientRect();
		const at = { x: box.left + 150, y: box.top + 50, target: viewport() };
		pointer('pointerdown', at);
		const held = viewport().scrollLeft;
		await nextFrame();
		await nextFrame();
		expect(viewport().scrollLeft).toBe(held);
		pointer('pointermove', { ...at, x: at.x + 5 });
		pointer('pointermove', { ...at, x: at.x + 25 });
		expect(viewport().scrollLeft).toBeCloseTo(Math.max(0, held - 20), -0.5);
		await release({ ...at, x: at.x + 25 });
		await atRest();
		expect([0, 300]).toContain(viewport().scrollLeft);
	});

	it('goes on to the slide after a press without a drag', async () => {
		await render(CarouselTest, {});
		await atRest();
		byTestId('next').click();
		await expect.poll(() => viewport().scrollLeft).toBeGreaterThan(160);
		const box = viewport().getBoundingClientRect();
		const at = { x: box.left + 150, y: box.top + 50, target: viewport() };
		pointer('pointerdown', at);
		pointer('pointerup', at);
		await expectAt('s1');
	});

	it('leaves a vertical drag, and a drag past the end, to the page', async () => {
		await render(CarouselTest, {});
		await atRest();
		await release(await dragBy(0, { y: 80 }));
		expect(viewport().scrollLeft).toBe(0);
		const box = viewport().getBoundingClientRect();
		pointer('pointerdown', { x: box.left + 100, y: box.top + 50 });
		// The first slide has nothing before it: an app can use this move, such as to go back.
		const move = pointer('pointermove', { x: box.left + 160, y: box.top + 50 });
		expect(move.defaultPrevented).toBe(false);
		pointer('pointerup', { x: box.left + 160, y: box.top + 50 });
		expect(byTestId('root').hasAttribute('data-dragging')).toBe(false);
	});

	// A link and an image have a drag of their own, with a picture under the pointer.
	it('starts no drag of the browser and no click with a drag past the end', async () => {
		const log = newLog();
		await render(CarouselTest, { log, controls: true });
		await atRest();
		const link = byTestId('link-s0');
		const nativeDrag = () =>
			link.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true }));
		const at = await dragBy(100, { target: link });
		expect(nativeDrag()).toBe(false);
		await release(at);
		link.click();
		expect(log.clicks).toBe(0);
		// The next press is a new one. It waits for the way back: a click of the test on a slide that
		// moves can scroll the viewport.
		await expect.poll(() => slide('s0').getAnimations().length).toBe(0);
		await userEvent.click(link);
		expect(log.clicks).toBe(1);
		// A finger keeps the drag of the browser, such as after a long press.
		pointer('pointerdown', { x: 100, pointerType: 'touch', target: link });
		expect(nativeDrag()).toBe(true);
	});

	it('drags on the vertical axis, and the other way in a right-to-left page', async () => {
		const screen = await render(CarouselTest, { orientation: 'vertical' });
		await atRest();
		await release(await dragBy(0, { y: -120 }));
		await expectAt('s1');
		screen.unmount();

		await render(CarouselTest, { dir: 'rtl' });
		await atRest();
		await release(await dragBy(200));
		await expectAt('s1');
	});

	it('goes over the end of a loop, with no limit', async () => {
		await render(CarouselTest, { slides: 3, loop: true });
		await atRest();
		await release(await dragBy(200));
		await expectAt('s2');
		await atRest();
		await release(await dragBy(-1100, { steps: 12 }));
		await expectAt('s0');
	});

	it('does not click a link at the end of a drag, and clicks it after a press', async () => {
		const log = newLog();
		await render(CarouselTest, { log, controls: true });
		await atRest();
		const link = byTestId('link-s0');
		await release(await dragBy(-100, { target: link }));
		link.click();
		expect(log.clicks).toBe(0);
		await atRest();
		await userEvent.click(link);
		expect(log.clicks).toBe(1);
	});

	it('lets the browser select in a field, and an element opt out', async () => {
		await render(CarouselTest, { controls: true });
		await atRest();
		await release(await dragBy(-150, { target: byTestId('input-s0') }));
		expect(viewport().scrollLeft).toBe(0);
		byTestId('link-s0').setAttribute('data-hk-swipe-ignore', '');
		await release(await dragBy(-150, { target: byTestId('link-s0') }));
		expect(viewport().scrollLeft).toBe(0);
	});

	it('ignores a finger, a pen, and each drag when it is off', async () => {
		const screen = await render(CarouselTest, {});
		await atRest();
		const x = viewport().getBoundingClientRect().left + 200;
		// The browser scrolls for these two.
		for (const pointerType of ['touch', 'pen']) {
			pointer('pointerdown', { x, pointerType });
			pointer('pointermove', { x: x - 100, pointerType });
			pointer('pointerup', { x: x - 100, pointerType });
		}
		expect(viewport().scrollLeft).toBe(0);
		await screen.rerender({ mouseDrag: false });
		await release(await dragBy(-150));
		expect(viewport().scrollLeft).toBe(0);
		await screen.rerender({ mouseDrag: true, disabled: true });
		await release(await dragBy(-150));
		expect(viewport().scrollLeft).toBe(0);
	});
});

describe('Carousel.Viewport, scrolled by the browser', () => {
	it('reports the slides that pass, and the slide at the end', async () => {
		const log = newLog();
		await render(CarouselTest, { log });
		await atRest();
		viewport().scrollTo({ left: 600, behavior: 'smooth' });
		await expectAt('s2');
		await expect.poll(() => log.ends, { timeout: 8000 }).toEqual([2]);
		expect(log.changes.at(-1)).toEqual([2, 'scroll']);
	});

	it('follows the wheel, and gives a wheel on the other axis to the page', async () => {
		await render(CarouselTest, {});
		await atRest();
		// This axis first: Firefox gives a series of wheel events to the target of the first one.
		await userEvent.wheel(viewport(), { delta: { x: 300 } });
		await expect.poll(() => current(), { timeout: 8000 }).not.toBe('s0');
		await atRest();
		expect(startOf(current()!)).toBe(0);
		const at = viewport().scrollLeft;
		await userEvent.wheel(viewport(), { delta: { y: 200 } });
		await atRest();
		expect(viewport().scrollLeft).toBe(at);
	});

	it('gives a movement of a button to the wheel', async () => {
		await render(CarouselTest, {});
		await atRest();
		byTestId('next').click();
		await expect.poll(() => viewport().scrollLeft).toBeGreaterThan(20);
		const wheel = new WheelEvent('wheel', { deltaX: -10, bubbles: true, cancelable: true });
		viewport().dispatchEvent(wheel);
		const at = viewport().scrollLeft;
		await nextFrame();
		expect(viewport().scrollLeft).toBe(at);
		// Nothing comes after it: the slides do not stay between two stops.
		await expect.poll(() => viewport().scrollLeft % 300, { timeout: 8000 }).toBe(0);
		await atRest();
		expect(viewport().scrollLeft % 300).toBe(0);
	});

	it('does not finish a scroll of the browser while a busy page makes no frames', async () => {
		const log = newLog();
		await render(CarouselTest, { log });
		await atRest();
		const port = viewport();
		let offset = 120;
		const writes: number[] = [];
		Object.defineProperty(port, 'scrollLeft', {
			configurable: true,
			get: () => offset,
			set: (value: number) => writes.push(value)
		});
		const waiting: FrameRequestCallback[] = [];
		const frames = vi
			.spyOn(window, 'requestAnimationFrame')
			.mockImplementation((callback) => waiting.push(callback));
		const makeFrame = () => waiting.splice(0).forEach((callback) => callback(performance.now()));
		// The scroll is on its way to the second slide, and the page stops here.
		port.dispatchEvent(new Event('scroll'));
		await expect.poll(() => waiting.length, { timeout: 8000 }).toBe(1);
		makeFrame();
		offset = 300;
		makeFrame();
		expect(writes).toEqual([]);
		port.dispatchEvent(new Event('scroll'));
		await expect.poll(() => (makeFrame(), log.ends), { timeout: 8000 }).toEqual([1]);
		expect(writes).toEqual([]);
		frames.mockRestore();
		delete (port as Partial<HTMLElement>).scrollLeft;
	});

	it('stays in its range during a long scroll of a loop', async () => {
		await render(CarouselTest, { slides: 4, loop: true });
		await atRest();
		for (let step = 0; step < 9; step++) {
			viewport().scrollBy({ left: 300, behavior: 'instant' });
			await expectAt(`s${(step + 1) % 4}`);
			await atRest();
		}
	});
});

// A press that does not move the slides stops a movement of the controls on its way. The index, the
// slide trigger, the text of the position and the slides must still agree at the end.
describe('Carousel.Viewport, pressed in a movement of the controls', () => {
	const at = () => {
		const box = viewport().getBoundingClientRect();
		return { x: box.left + 150, y: box.top + 50, target: viewport() };
	};
	const touches = (type: string, count: number) =>
		viewport().dispatchEvent(
			Object.defineProperty(new Event(type, { bubbles: true }), 'touches', {
				value: { length: count }
			})
		);
	const ways: [string, () => void | Promise<void>][] = [
		[
			'a click',
			() => {
				pointer('pointerdown', at());
				pointer('pointerup', at());
			}
		],
		[
			'a drag across the axis',
			() => {
				pointer('pointerdown', at());
				pointer('pointermove', { ...at(), y: at().y + 40 });
				pointer('pointerup', { ...at(), y: at().y + 40 });
			}
		],
		[
			'a tap of a finger',
			() => {
				touches('touchstart', 1);
				touches('touchend', 0);
			}
		],
		[
			'a wheel that moves nothing',
			() => void viewport().dispatchEvent(new WheelEvent('wheel', { deltaX: 1, bubbles: true }))
		]
	];
	// Without `snap`, a press late in the movement leaves the slides where they are: the slide of
	// the index is then only the closest one.
	const agree = async (index: number, { free = false } = {}) => {
		if (free) {
			await atRest();
			expect(Math.abs(startOf(`s${index}`))).toBeLessThan(150);
		} else await expectAt(`s${index}`);
		const dot = byTestId('indicators').querySelector<HTMLElement>('[aria-current="true"]')!;
		expect(dot.dataset.carouselSlideTrigger).toBe(String(index));
		expect(byTestId('status').textContent).toBe(`${index + 1} of 5`);
	};

	describe.each([
		['without a loop', {}],
		['in a loop', { loop: true }],
		['without snap', { snap: false }]
	])('%s', (_, props) => {
		it.each(ways)('goes on to the slide after %s', async (_, press) => {
			const log = newLog();
			await render(CarouselTest, { ...props, log });
			await atRest();
			byTestId('next').click();
			// Early in the movement: the slide before it is still the closest one.
			await expect.poll(() => viewport().scrollLeft % 300, { interval: 5 }).toBeGreaterThan(10);
			await press();
			// A finger and a wheel give the slides back to the carousel only after a short wait.
			await expect.poll(() => log.ends, { timeout: 8000 }).toEqual([1]);
			await agree(1, { free: 'snap' in props });
			expect(log.changes).toEqual([[1, 'next']]);
		});
	});

	// In a browser, the event of the last scroll offset that the carousel wrote can come after the
	// press: it is not a move of the user.
	it.each([['mouse'], ['finger']])(
		'keeps the index when a scroll event is late after the press of a %s',
		async (kind) => {
			const log = newLog();
			await render(CarouselTest, { log });
			await atRest();
			byTestId('next').click();
			await expect.poll(() => viewport().scrollLeft).toBeGreaterThan(10);
			if (kind === 'mouse') pointer('pointerdown', at());
			else touches('touchstart', 1);
			viewport().dispatchEvent(new Event('scroll'));
			expect(log.changes).toEqual([[1, 'next']]);
			if (kind === 'mouse') pointer('pointerup', at());
			else touches('touchend', 0);
			await expect.poll(() => log.ends, { timeout: 8000 }).toEqual([1]);
			await agree(1);
		}
	);

	it('goes on to the slide of a slide trigger that is far', async () => {
		await render(CarouselTest, {});
		await atRest();
		byTestId('indicators').querySelectorAll('button')[3].click();
		await expect.poll(() => viewport().scrollLeft).toBeGreaterThan(100);
		pointer('pointerdown', at());
		pointer('pointerup', at());
		await agree(3);
	});

	it('keeps them together after a change of the size in the movement', async () => {
		const screen = await render(CarouselTest, {});
		await atRest();
		byTestId('next').click();
		await expect.poll(() => viewport().scrollLeft).toBeGreaterThan(10);
		pointer('pointerdown', at());
		await screen.rerender({ width: 240 });
		await nextFrame();
		await nextFrame();
		pointer('pointerup', at());
		await agree(1);
	});
});

// Only Chromium takes real touches from a test. The browser scrolls, with its own momentum.
describe.runIf(server.browser === 'chromium')('Carousel.Viewport, moved with a finger', () => {
	/** A swipe of `x` pixels in some frames. Fast ones have momentum after the finger is up. */
	async function swipe(x: number, y = 0, steps = 6, held?: () => Promise<unknown>) {
		const session = cdp();
		const box = viewport().getBoundingClientRect();
		// The test runs in a frame of the page.
		const frame = window.frameElement?.getBoundingClientRect() ?? { left: 0, top: 0, width: 0 };
		const scale = frame.width ? frame.width / window.innerWidth : 1;
		const at = (part: number) => ({
			x: frame.left + (box.left + box.width / 2 + x * (part - 0.5)) * scale,
			y: frame.top + (box.top + box.height / 2 + y * (part - 0.5)) * scale
		});
		const send = (type: string, touchPoints: unknown[]) =>
			session.send('Input.dispatchTouchEvent', { type, touchPoints } as never);
		await send('touchStart', [at(0)]);
		for (let step = 1; step <= steps; step++) {
			await send('touchMove', [at(step / steps)]);
			await nextFrame();
		}
		await held?.();
		await send('touchEnd', []);
	}

	it.each([
		['slides', {}],
		['a loop', { loop: true }],
		['a virtual list', { virtual: true, slides: 1000, indicators: 'none' }],
		['a virtual loop', { virtual: true, slides: 1000, loop: true, indicators: 'none' }],
		['stacked slides', { stacked: true }]
	] as const)('scrolls %s, and stops at one', async (_, props) => {
		const log = newLog();
		await render(CarouselTest, { ...props, log });
		await atRest();
		await swipe(-220);
		await expect.poll(() => log.ends.length, { timeout: 8000 }).toBe(1);
		await atRest();
		const index = Number(slide(current()!).dataset.index);
		expect(index).toBeGreaterThan(0);
		expect(log.ends).toEqual([index]);
		const { stacked } = props as { stacked?: boolean };
		if (!stacked) expect(Math.abs(startOf(current()!))).toBeLessThan(2);
		expect(log.changes.every(([, reason]) => reason === 'scroll')).toBe(true);
		// A finger that comes back takes the slides again.
		await swipe(220);
		await expect.poll(() => log.ends.length, { timeout: 8000 }).toBe(2);
		await atRest();
		expect(log.ends[1]).toBeLessThan(index);
	});

	it('takes the slides from a movement of the controls', async () => {
		await render(CarouselTest, { slides: 8 });
		await atRest();
		byTestId('next').click();
		await nextFrame();
		await swipe(-220);
		await arrive(() => current()!);
		expect(Math.abs(startOf(current()!))).toBeLessThan(2);
	});

	it('takes the height of the slide that it goes back to, with automatic height', async () => {
		const heights = [100, 180, 60];
		const list = heights.map((height, index) => ({ id: `s${index}`, height }));
		const height = () => viewport().getBoundingClientRect().height;
		await render(CarouselTest, { slides: list, autoHeight: true });
		await atRest();
		// Less than half of the way, and the finger stays before it lets go: no momentum.
		await swipe(-100, 0, 6, () => expect.poll(height).toBe(180));
		await expectAt('s0');
		await expect.poll(height).toBe(100);
	});

	it('gives a vertical swipe to the page', async () => {
		await render(CarouselTest, {});
		await atRest();
		await swipe(10, -150);
		await atRest();
		expect(viewport().scrollLeft).toBe(0);
	});

	it('does not keep the scroll of the page for a vertical carousel at its first or last slide', async () => {
		// A finger that starts on the carousel at an end must scroll the page. A horizontal carousel
		// keeps the swipe on its own axis, thus the browser does not go back to the previous page.
		await render(CarouselTest, { orientation: 'vertical' });
		await atRest();
		expect(getComputedStyle(viewport()).overscrollBehaviorY).toBe('auto');
		expect(getComputedStyle(viewport()).overscrollBehaviorX).toBe('auto');
	});

	it('keeps a swipe past the last slide of a horizontal carousel out of the browser history', async () => {
		await render(CarouselTest, {});
		await atRest();
		expect(getComputedStyle(viewport()).overscrollBehaviorX).toBe('contain');
		expect(getComputedStyle(viewport()).overscrollBehaviorY).toBe('auto');
	});
});

describe('Carousel.Viewport, dragged with a mouse past an end', () => {
	/** How far the slides give way at the most: an eighth of the viewport of 300 px. */
	const LIMIT = 38;
	/** Nothing of the way past the end stays on a slide. */
	function expectNoTrace(id: string) {
		expect(slide(id).style.translate).toBe('');
		expect(slide(id).style.willChange).toBe('');
		expect(slide(id).getAnimations()).toEqual([]);
	}

	it('gives way by less and less, and goes back after the release', async () => {
		const log = newLog();
		await render(CarouselTest, { log });
		await atRest();
		const at = await dragBy(100);
		const near = startOf('s0');
		expect(near).toBeGreaterThan(5);
		expect(near).toBeLessThan(LIMIT);
		pointer('pointermove', { ...at, x: at.x + 600 });
		const far = startOf('s0');
		expect(far).toBeGreaterThan(near);
		expect(far).toBeLessThanOrEqual(LIMIT);
		expect(viewport().scrollLeft).toBe(0);
		// Back to where it passed the end.
		pointer('pointermove', { ...at, x: at.x - 100 });
		expect(startOf('s0')).toBe(0);
		expect(viewport().scrollLeft).toBe(0);
		pointer('pointermove', at);

		await release(at);

		// On the way back, not there at once.
		expect(startOf('s0')).toBeGreaterThan(0);
		await expect.poll(() => slide('s0').getAnimations().length).toBe(0);
		await atRest();
		expect(startOf('s0')).toBe(0);
		expect(viewport().scrollLeft).toBe(0);
		expect(viewport().style.scrollSnapType).toBe('x mandatory');
		expectNoTrace('s0');
		expect(log.changes).toEqual([]);
		expect(current()).toBe('s0');
	});

	it('gives way past the last slide in a drag that started between the slides', async () => {
		const log = newLog();
		await render(CarouselTest, { log, slides: 3 });
		await atRest();
		byTestId('next').click();
		await expectAt('s1');
		const at = await dragBy(-700);
		expect(viewport().scrollLeft).toBe(600);
		expect(startOf('s2')).toBeLessThan(-5);
		expect(startOf('s2')).toBeGreaterThanOrEqual(-LIMIT);

		await release(at);

		await expect.poll(() => slide('s2').getAnimations().length).toBe(0);
		await expectAt('s2');
		expect(viewport().scrollLeft).toBe(600);
		expectNoTrace('s2');
		expect(log.changes.map(([index]) => index)).toEqual([1, 2]);
	});

	it.each([
		['a vertical carousel', { orientation: 'vertical' as const }, 0, 200],
		['a right-to-left page', { dir: 'rtl' as const }, -200, 0]
	])('gives way the way that the pointer goes in %s', async (_, props, x, y) => {
		await render(CarouselTest, props);
		await atRest();

		const at = await dragBy(x, { y });

		// From the start edge of the axis: down, or to the left in a right-to-left page.
		expect(startOf('s0')).toBeGreaterThan(5);
		expect(startOf('s0')).toBeLessThan(LIMIT);
		await release(at);
		await expect.poll(() => startOf('s0')).toBe(0);
		await expect.poll(() => slide('s0').getAnimations().length).toBe(0);
		expectNoTrace('s0');
	});

	it('goes back at once for a user who asks for less motion', async () => {
		vi.spyOn(window, 'matchMedia').mockImplementation(
			(query) => ({ matches: query.includes('reduce') }) as MediaQueryList
		);
		await render(CarouselTest, {});
		await atRest();
		const at = await dragBy(200);
		expect(startOf('s0')).toBeGreaterThan(5);

		await release(at);

		expect(startOf('s0')).toBe(0);
		expectNoTrace('s0');
		vi.restoreAllMocks();
	});

	it('takes the slides again while they are on their way back', async () => {
		await render(CarouselTest, {});
		await atRest();
		await release(await dragBy(200));

		const at = await dragBy(100);

		expect(startOf('s0')).toBeGreaterThan(5);
		expect(startOf('s0')).toBeLessThan(LIMIT);
		await release(at);
		await expect.poll(() => startOf('s0')).toBe(0);
		await expect.poll(() => viewport().style.scrollSnapType).toBe('x mandatory');
		expectNoTrace('s0');
	});

	it('leaves the drag past the end of an inner carousel to the outer one', async () => {
		await render(CarouselNestedTest, {});
		const inner = byTestId('inner');
		const outer = byTestId('outer');
		await atRest(outer);
		await atRest(inner);
		const [inside] = inner.querySelectorAll<HTMLElement>('[data-carousel-item]');
		const [around] = outer.querySelectorAll<HTMLElement>(':scope > [data-carousel-item]');

		const at = await dragBy(150, { target: inner, port: inner });

		expect(inside.style.translate).toBe('');
		expect(around.style.translate).not.toBe('');
		// Back into the slides: the drag is one of the outer carousel, the one that gave way.
		pointer('pointermove', { ...at, x: at.x - 300 });
		expect(inner.scrollLeft).toBe(0);
		expect(outer.scrollLeft).toBeGreaterThan(100);
		await release({ ...at, x: at.x - 300 });
		await atRest(outer);
		expect(around.style.translate).toBe('');
	});

	/** A press in the middle of the viewport, and moves of the mouse from there. */
	function press() {
		const box = viewport().getBoundingClientRect();
		const from = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
		let at = { ...from, target: viewport() };
		pointer('pointerdown', at);
		return {
			to(x: number, y = 0) {
				at = { ...at, x: from.x + x, y: from.y + y };
				pointer('pointermove', at);
			},
			get at() {
				return at;
			}
		};
	}

	// `past` is the way of the pointer beyond the end. `into` is where the slide at that end goes,
	// from the start edge, for each pixel into the slides.
	it.each([
		{ name: 'at the first slide', props: {}, past: [1, 0], id: 's0', into: -1 },
		{ name: 'at the last slide', props: {}, past: [-1, 0], id: 's2', into: 1 },
		{
			name: 'on the vertical axis',
			props: { orientation: 'vertical' as const },
			past: [0, 1],
			id: 's0',
			into: -1
		},
		{ name: 'right to left', props: { dir: 'rtl' as const }, past: [-1, 0], id: 's0', into: -1 }
	])(
		'turns into a drag of the slides when it comes back through its start, $name',
		async ({ props, past: [x, y], id, into }) => {
			const log = newLog();
			const onPlayingChange = vi.fn();
			const autoplay = { interval: 60_000, onPlayingChange };
			await render(CarouselTest, { ...props, log, autoplay, slides: 3, controls: true });
			await atRest();
			if (id === 's2') {
				byTestId('autoplay').click();
				byTestId('next').click();
				await expectAt('s1');
				byTestId('next').click();
				await expectAt('s2');
				byTestId('autoplay').click();
				onPlayingChange.mockClear();
				log.ends.length = log.changes.length = 0;
			}
			const mouse = press();
			const to = (way: number) => mouse.to(x * way, y * way);
			// The first move passes the threshold of the drag: the way is from there.
			to(5);

			to(45);
			expect(startOf(id) * into).toBeLessThan(-5);
			expect(onPlayingChange).not.toHaveBeenCalled();
			to(5);
			expect(startOf(id)).toBe(0);

			// Into the slides, one pixel of them for each one of the pointer.
			to(3);
			expect(startOf(id)).toBe(2 * into);
			to(-95);
			expect(startOf(id)).toBe(100 * into);
			expect(slide(id).style.translate).toBe('');
			await nextFrame();
			expect(byTestId('root').dataset.dragging).toBe('true');
			// The end resists again, and the slides come back from it.
			to(45);
			expect(startOf(id) * into).toBeLessThan(-5);
			expect(startOf(id) * into).toBeGreaterThanOrEqual(-LIMIT);
			to(-195);
			expect(startOf(id)).toBe(200 * into);

			await release(mouse.at);

			byTestId(`link-${id}`).click();
			expect(log.clicks).toBe(0);
			await expectAt('s1');
			await atRest();
			expect(log.changes).toEqual([[1, 'drag']]);
			expect(log.ends).toEqual([1]);
			expect(onPlayingChange.mock.calls).toEqual([[false]]);
			expectNoTrace(id);
			expect(viewport().style.scrollSnapType).toContain('mandatory');
		}
	);

	it('flicks to the next slide after it came back into the slides', async () => {
		await render(CarouselTest, {});
		await atRest();
		let time = performance.now();
		const clock = vi.spyOn(performance, 'now').mockImplementation(() => time);
		const mouse = press();
		for (const x of [5, 45, -5, -25, -45]) {
			time += 16;
			mouse.to(x);
		}
		pointer('pointerup', mouse.at);
		clock.mockRestore();

		await expectAt('s1');
	});

	// Each way that a drag can end with no release of the button over the page.
	const endings = {
		'the browser takes the pointer': () => pointer('pointercancel', { x: 0 }),
		'the button went up out of the window': () => pointer('pointermove', { x: 0, buttons: 0 }),
		'mouseDrag turns off': (screen: Screen) => screen.rerender({ mouseDrag: false }),
		'the carousel goes': (screen: Screen) => screen.rerender({ shown: false })
	};
	type Screen = Awaited<ReturnType<typeof render>>;

	it.each(Object.keys(endings) as (keyof typeof endings)[])(
		'leaves no trace on a slide when %s',
		async (ending) => {
			const screen = await render(CarouselTest, { slides: 2 });
			await atRest();
			// A drag past the end from its start, then one that gets there through the slides.
			for (const from of ['s0', 's1']) {
				const item = slide(from);
				const at = await dragBy(from === 's0' ? 200 : -700);
				expect(item.style.translate).not.toBe('');

				await endings[ending](screen);

				await expect.poll(() => item.getAnimations().length).toBe(0);
				expect(item.style.translate).toBe('');
				if (ending === 'the carousel goes') return;
				await expect.poll(() => viewport().style.scrollSnapType).toBe('x mandatory');
				pointer('pointerup', at);
				await screen.rerender({ mouseDrag: true });
				byTestId('next').click();
				await expectAt('s1');
			}
		}
	);
});

describe('Carousel.Viewport in a slide of another carousel', () => {
	const inner = () => byTestId('inner');
	const outer = () => byTestId('outer');

	it('moves the inner slides first, and the outer ones at the end of them', async () => {
		await render(CarouselNestedTest, {});
		await atRest(outer());
		await atRest(inner());
		await release(await dragBy(-150, { target: inner(), port: inner() }));
		await atRest(inner());
		expect(inner().scrollLeft).toBe(200);
		expect(outer().scrollLeft).toBe(0);
		// The inner carousel is at its end.
		await release(await dragBy(-200, { target: inner(), port: inner() }));
		await atRest(outer());
		expect(inner().scrollLeft).toBe(200);
		expect(outer().scrollLeft).toBe(300);
	});

	it('gives the arrow keys to the carousel with the focus', async () => {
		await render(CarouselNestedTest, {});
		await atRest(outer());
		await atRest(inner());
		inner().focus();
		await userEvent.keyboard('{ArrowRight}');
		await atRest(inner());
		expect(inner().scrollLeft).toBe(200);
		expect(outer().scrollLeft).toBe(0);
	});

	it('takes its own layout from the CSS of its root, and none from the outer carousel', async () => {
		const outerStyle =
			'--carousel-slides-per-view:3;--carousel-gap:30px;--carousel-slide-size:250px';
		const screen = await render(CarouselNestedTest, { outerStyle });
		await atRest(inner());
		const [first, second] = inner().querySelectorAll<HTMLElement>('[data-carousel-item]');
		const place = () => [first.offsetWidth, second.offsetLeft - first.offsetLeft];
		expect(place()).toEqual([200, 200]);
		await screen.rerender({
			outerStyle,
			innerStyle: '--carousel-slides-per-view:2;--carousel-gap:10px'
		});
		await expect.poll(place).toEqual([95, 105]);
	});

	it('does not take the layout of the outer carousel', async () => {
		await render(CarouselNestedTest, { slidesPerView: 1.5, gap: 20 });
		await atRest(inner());
		const slides = [...inner().querySelectorAll<HTMLElement>('[data-carousel-item]')];
		expect(slides[0].offsetWidth).toBe(inner().clientWidth);
		expect(slides[1].offsetLeft).toBe(inner().clientWidth);
	});
});

describe('Carousel.Viewport, at its unmount', () => {
	it('leaves no timer, no listener and no observer', async () => {
		// The listeners that stay on the page, from the mount of the carousel on.
		const left = new Set<unknown[]>();
		const spies = [window, document].flatMap((target) => {
			const add = target.addEventListener;
			const remove = target.removeEventListener;
			return [
				vi.spyOn(target, 'addEventListener').mockImplementation(function (...args: unknown[]) {
					left.add(args);
					add.apply(target, args as never);
				}),
				vi.spyOn(target, 'removeEventListener').mockImplementation(function (...args: unknown[]) {
					for (const other of left) {
						if (other[0] === args[0] && other[1] === args[1]) left.delete(other);
					}
					remove.apply(target, args as never);
				})
			];
		});
		const disconnect = vi.spyOn(ResizeObserver.prototype, 'disconnect');
		const errors: unknown[] = [];
		const onError = (event: ErrorEvent) => errors.push(event.message);

		const log = newLog();
		const autoplay = { interval: 100, stopOnInteraction: false };
		const screen = await render(CarouselTest, { log, slides: 6, loop: true, autoplay });
		await expect.poll(() => log.changes.length).toBeGreaterThan(0);
		// In a drag, and with a movement on its way.
		await dragBy(-100);
		screen.unmount();
		const { length } = log.changes;
		for (const spy of spies) spy.mockRestore();
		window.addEventListener('error', onError);
		expect(disconnect).toHaveBeenCalled();
		disconnect.mockRestore();
		const gesture = ['pointermove', 'pointerup', 'pointercancel', 'click', 'visibilitychange'];
		const names = [...left].map(([type]) => type as string);
		expect(names.filter((name) => gesture.includes(name))).toEqual([]);
		// Longer than each timer of the carousel.
		await new Promise((resolve) => setTimeout(resolve, 250));
		window.removeEventListener('error', onError);
		expect(errors).toEqual([]);
		expect(log.changes.length).toBe(length);
	});
});
