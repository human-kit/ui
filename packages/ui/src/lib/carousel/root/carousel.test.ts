import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import CarouselTest from './carousel-test.svelte';
import {
	atRest,
	byTestId,
	current,
	expectAt,
	inPort,
	newLog,
	dragBy,
	pointer,
	nextFrame,
	release,
	slide,
	slides,
	startOf,
	viewport
} from '../../test-utils/carousel.js';

beforeEach(async () => {
	await userEvent.hover(byTestId('outside') ?? document.body).catch(() => {});
});

describe('Carousel, by its controls', () => {
	it('goes forward and back, and reports the change at the start and the end of it', async () => {
		const log = newLog();
		await render(CarouselTest, { log });
		await atRest();
		expect(current()).toBe('s0');
		expect(byTestId('status').textContent).toBe('1 of 5');
		expect(log).toMatchObject({ changes: [], ends: [] });

		await userEvent.click(byTestId('next'));
		// The controls show the target at once, before the slides are there.
		expect(byTestId('status').textContent).toBe('2 of 5');
		await expectAt('s1');
		await atRest();
		await userEvent.click(byTestId('previous'));
		await expectAt('s0');
		await atRest();
		expect(log.changes).toEqual([
			[1, 'next'],
			[0, 'previous']
		]);
		expect(log.ends).toEqual([1, 0]);
	});

	it('counts each press of a fast series from the end of the movement', async () => {
		const log = newLog();
		await render(CarouselTest, { log });
		await atRest();
		const next = byTestId('next');
		next.click();
		await nextFrame();
		await nextFrame();
		next.click();
		next.click();
		await expectAt('s3');
		await atRest();
		expect(log.changes.map(([index]) => index)).toEqual([1, 2, 3]);
		expect(log.ends).toEqual([3]);
	});

	it('turns around in a movement, from where the slides are', async () => {
		await render(CarouselTest, {});
		await atRest();
		byTestId('next').click();
		await expect.poll(() => viewport().scrollLeft).toBeGreaterThan(40);
		const at = viewport().scrollLeft;
		byTestId('previous').click();
		// The next frame starts there: see the tests of the spring for the rest of the way.
		expect(viewport().scrollLeft).toBe(at);
		await expectAt('s0');
	});

	it('keeps the focus on a button that has no slide to go to', async () => {
		await render(CarouselTest, { slides: 2 });
		await atRest();
		const next = byTestId('next');
		next.focus();
		await userEvent.keyboard('{Enter}');
		await expectAt('s1');
		expect(next.getAttribute('aria-disabled')).toBe('true');
		expect(next.hasAttribute('disabled')).toBe(false);
		expect(document.activeElement).toBe(next);
		await userEvent.keyboard('{Enter}');
		await atRest();
		expect(current()).toBe('s1');
	});

	it('has one slide trigger per stop, and goes to its slide', async () => {
		await render(CarouselTest, { slides: 6, slidesPerView: 3, moveBy: 'page' });
		await atRest();
		const dots = () => [...byTestId('indicators').querySelectorAll('button')];
		expect(dots().map((dot) => dot.dataset.carouselSlideTrigger)).toEqual(['0', '3']);
		expect(dots()[0].getAttribute('aria-current')).toBe('true');
		dots()[1].click();
		await expectAt('s3');
		expect(dots()[1].getAttribute('aria-current')).toBe('true');
		expect(dots()[0].hasAttribute('aria-current')).toBe(false);
	});

	it('goes to a slide with the methods of its context', async () => {
		const log = newLog();
		await render(CarouselTest, { log });
		await atRest();
		log.context!.scrollTo(4);
		await expectAt('s4');
		log.context!.scrollTo(1, { instant: true });
		expect(viewport().scrollLeft).toBe(300);
		log.context!.next();
		await expectAt('s2');
		log.context!.previous();
		await expectAt('s1');
		// Out of the range: the closest slide.
		log.context!.scrollTo(99);
		await expectAt('s4');
		expect(log.context!.canNext).toBe(false);
		expect(log.context!.canPrevious).toBe(true);
		expect(log.changes.every(([, reason]) => reason === 'imperative-action')).toBe(true);
	});

	it('moves nothing that the user does while it is disabled, but follows the index', async () => {
		const screen = await render(CarouselTest, { disabled: true, index: 0 });
		await atRest();
		expect(byTestId('next').hasAttribute('disabled')).toBe(true);
		expect(byTestId('indicators').querySelector('button')!.hasAttribute('disabled')).toBe(true);
		expect(getComputedStyle(viewport()).overflowX).toBe('hidden');
		expect(viewport().tabIndex).toBe(-1);
		await screen.rerender({ index: 2 });
		await expectAt('s2');
	});
});

describe('Carousel, by its index', () => {
	it('starts at the default index, without a movement or a change', async () => {
		const log = newLog();
		await render(CarouselTest, { log, defaultIndex: 3 });
		await atRest();
		expect(startOf('s3')).toBe(0);
		expect(log.changes).toEqual([]);
	});

	it('follows a new index', async () => {
		const screen = await render(CarouselTest, { index: 1 });
		await atRest();
		expect(startOf('s1')).toBe(0);
		await screen.rerender({ index: 4 });
		await expectAt('s4');
	});

	it('goes back when the parent does not accept a change', async () => {
		const log = newLog();
		await render(CarouselTest, { log, index: 1, controlledIndex: true, refuse: true });
		await atRest();
		byTestId('next').click();
		await atRest();
		expect(current()).toBe('s1');
		expect(startOf('s1')).toBe(0);
		// A second try is a second change for the parent.
		byTestId('next').click();
		expect(log.changes).toEqual([
			[2, 'next'],
			[2, 'next']
		]);
		// The browser scrolls also a controlled carousel. It goes back when the scroll ends.
		viewport().scrollTo({ left: 600, behavior: 'instant' });
		await expect.poll(() => log.changes.at(-1)).toEqual([2, 'scroll']);
		await expectAt('s1');
		expect(log.ends).toEqual([]);
	});

	it('moves a controlled carousel when the parent accepts', async () => {
		const log = newLog();
		await render(CarouselTest, { log, index: 0, controlledIndex: true });
		await atRest();
		byTestId('next').click();
		await expectAt('s1');
		await atRest();
		expect(log.ends).toEqual([1]);
	});
});

describe('Carousel, by its layout', () => {
	it('shows a part of the next slide, and ends at the end of the content', async () => {
		await render(CarouselTest, { slides: 4, slidesPerView: 1.5, gap: 12 });
		await atRest();
		expect(inPort()).toEqual(['s0', 's1']);
		expect(startOf('s1')).toBeCloseTo((300 - 6) / 1.5 + 12, 0);
		const last = byTestId('next');
		last.click();
		last.click();
		last.click();
		await atRest();
		const end = slide('s3').getBoundingClientRect().right;
		expect(end).toBeCloseTo(viewport().getBoundingClientRect().right, 0);
		expect(last.getAttribute('aria-disabled')).toBe('true');
	});

	it('takes the number of slides and the gap from CSS', async () => {
		await render(CarouselTest, {
			slides: 8,
			viewportStyle: '--carousel-slides-per-view:3;--carousel-gap:15px'
		});
		await atRest();
		expect(inPort()).toEqual(['s0', 's1', 's2']);
		expect(startOf('s1')).toBe(105);
		expect(byTestId('indicators').children.length).toBe(6);
	});

	it.each([
		['start', 0],
		['center', 100],
		['end', 200]
	] as const)('aligns the current slide to the %s', async (align, start) => {
		await render(CarouselTest, { slides: 9, slidesPerView: 3, align, defaultIndex: 4 });
		await atRest();
		expect(startOf('s4')).toBe(start);
		byTestId('next').click();
		await expectAt('s5', start);
	});

	it('keeps the inline styles of the consumer when an option changes', async () => {
		const screen = await render(CarouselTest, {
			height: 120,
			viewportStyle: ';max-width:290px',
			slides: 4
		});
		await atRest();
		await screen.rerender({ slidesPerView: 2, gap: 10 });
		await expect.poll(() => inPort()).toEqual(['s0', 's1']);
		expect([viewport().offsetHeight, viewport().offsetWidth]).toEqual([120, 290]);
		// The height comes from the slides for a time, and from the consumer again after it.
		await screen.rerender({ autoHeight: true });
		await expect.poll(() => viewport().offsetHeight).not.toBe(120);
		await screen.rerender({ autoHeight: false });
		await expect.poll(() => viewport().offsetHeight).toBe(120);
	});

	it('takes the variables from a class of the root', async () => {
		await render(CarouselTest, {
			css: '[data-carousel-root]{--carousel-slides-per-view:3;--carousel-gap:15px}'
		});
		await atRest();
		expect(inPort()).toEqual(['s0', 's1', 's2']);
		expect(startOf('s1')).toBe(105);
	});

	describe.each(['x', 'y'] as const)('on the %s axis', (axis) => {
		const orientation = axis === 'y' ? 'vertical' : 'horizontal';
		const other = axis === 'y' ? 'x' : 'y';
		const edges = (element = byTestId('root')) =>
			(['has-overflow', 'start', 'end'] as const).filter((name) =>
				element.hasAttribute(
					name === 'has-overflow' ? `data-${name}-${axis}` : `data-overflow-${axis}-${name}`
				)
			);

		it('tells where there are more slides', async () => {
			await render(CarouselTest, { orientation, slides: 3 });
			await atRest();
			expect(edges()).toEqual(['has-overflow', 'end']);
			expect(edges(viewport())).toEqual(edges());
			expect(byTestId('root').hasAttribute(`data-has-overflow-${other}`)).toBe(false);
			byTestId('next').click();
			await expectAt('s1');
			expect(edges()).toEqual(['has-overflow', 'start', 'end']);
			byTestId('next').click();
			await expectAt('s2');
			expect(edges()).toEqual(['has-overflow', 'start']);
		});

		it('tells that every slide fits, and that a loop has no edge', async () => {
			const screen = await render(CarouselTest, { orientation, slides: 3, slidesPerView: 3 });
			await atRest();
			expect(edges()).toEqual([]);
			await screen.rerender({ slides: 5, slidesPerView: 1, loop: true });
			await expect.poll(() => edges()).toEqual(['has-overflow', 'start', 'end']);
		});
	});

	it('holds slides of different sizes', async () => {
		const sizes = [120, 260, 80, 200, 150, 300];
		const slides = sizes.map((size, index) => ({ id: `s${index}`, size }));
		await render(CarouselTest, { slides, gap: 10 });
		await atRest();
		byTestId('next').click();
		await expectAt('s1');
		byTestId('next').click();
		await expectAt('s2');
		expect(startOf('s3')).toBe(90);
	});

	it('scrolls on the vertical axis', async () => {
		const log = newLog();
		await render(CarouselTest, { log, orientation: 'vertical', gap: 10 });
		await atRest();
		byTestId('next').click();
		await expectAt('s1');
		expect(viewport().scrollTop).toBe(210);
		viewport().focus();
		await userEvent.keyboard('{ArrowDown}');
		await expectAt('s2');
		await userEvent.keyboard('{ArrowRight}');
		await atRest();
		expect(current()).toBe('s2');
	});

	it('goes the other way in a right-to-left page', async () => {
		await render(CarouselTest, { dir: 'rtl', slides: 6, slidesPerView: 2, gap: 10 });
		await atRest();
		expect(startOf('s0')).toBe(0);
		byTestId('next').click();
		await expectAt('s1');
		expect(viewport().scrollLeft).toBeLessThan(0);
		viewport().focus();
		await userEvent.keyboard('{ArrowLeft}');
		await expectAt('s2');
		await userEvent.keyboard('{ArrowRight}');
		await expectAt('s1');
	});

	it('follows a direction that changes after the mount', async () => {
		await render(CarouselTest, { slides: 6, defaultIndex: 1 });
		await atRest();
		viewport().closest<HTMLElement>('[dir]')!.dir = 'rtl';
		await atRest();
		expect(current()).toBe('s1');
		expect(startOf('s1')).toBe(0);
		viewport().focus();
		await userEvent.keyboard('{ArrowLeft}');
		await expectAt('s2');
		viewport().closest<HTMLElement>('[dir]')!.dir = 'ltr';
		await atRest();
		expect(startOf('s2')).toBe(0);
		await userEvent.keyboard('{ArrowRight}');
		await expectAt('s3');
	});

	it('works with no slide, one slide, and fewer slides than the viewport shows', async () => {
		const screen = await render(CarouselTest, { slides: 0 });
		await atRest();
		expect(byTestId('status').textContent).toBe('0 of 0');
		expect(byTestId('next').getAttribute('aria-disabled')).toBe('true');
		await screen.rerender({ slides: 1 });
		await expect.poll(() => byTestId('status').textContent).toBe('1 of 1');
		await atRest();
		expect(current()).toBe('s0');
		await screen.rerender({ slides: 2, slidesPerView: 3, loop: true });
		await expect.poll(() => byTestId('status').textContent).toBe('1 of 2');
		await atRest();
		expect(inPort()).toEqual(['s0', 's1']);
		expect(byTestId('next').getAttribute('aria-disabled')).toBe('true');
		expect(byTestId('root').hasAttribute('data-loop')).toBe(false);
	});

	it('keeps the slide at its place when the size changes, also in a movement', async () => {
		const screen = await render(CarouselTest, { defaultIndex: 2 });
		await atRest();
		await screen.rerender({ width: 420 });
		await expect.poll(() => slide('s2').getBoundingClientRect().width).toBe(420);
		await expectAt('s2');
		byTestId('next').click();
		await nextFrame();
		await screen.rerender({ width: 260 });
		await expectAt('s3');
		expect(slide('s3').getBoundingClientRect().width).toBe(260);
	});

	it('keeps the current slide when the browser moves the offset before the new size is measured', async () => {
		// A turn of the phone: the browser keeps the slide that it snapped to, and it moves the offset
		// to the new place of the slide. Its scroll event can come before the observer of the size.
		const log = newLog();
		await render(CarouselTest, { log, defaultIndex: 3, slidesPerView: 1.15, gap: 12 });
		await atRest();
		expect(current()).toBe('s3');
		const box = byTestId('root').parentElement!;
		for (const width of [420, 300]) {
			box.style.width = `${width}px`;
			const port = viewport();
			port.scrollLeft +=
				slide('s3').getBoundingClientRect().left - port.getBoundingClientRect().left;
			port.dispatchEvent(new Event('scroll'));
			await expectAt('s3');
			expect(slide('s3').getBoundingClientRect().width).toBeGreaterThan(width * 0.8);
		}
		expect(log.changes).toEqual([]);
	});

	it('goes on to read the scroll after a change that the size observer does not report', async () => {
		const log = newLog();
		await render(CarouselTest, { log, viewportStyle: 'box-sizing:content-box;width:300px' });
		await atRest();
		const port = viewport();
		// The padding changes the scroll port, and the content box stays the same.
		port.style.paddingInline = '10px';
		port.dispatchEvent(new Event('scroll'));
		await nextFrame();
		await nextFrame();
		await nextFrame();
		port.scrollLeft = 2 * (port.clientWidth + 0);
		await expectAt('s2', 0);
		expect(log.changes.at(-1)).toEqual([2, 'scroll']);
	});

	it('comes back to its slide after a time out of the layout', async () => {
		const screen = await render(CarouselTest, { defaultIndex: 2 });
		await atRest();
		await screen.rerender({ hidden: true });
		await nextFrame();
		await nextFrame();
		await screen.rerender({ hidden: false });
		await expectAt('s2');
	});

	it('mounts in a hidden tab, and starts at its slide when it shows', async () => {
		const screen = await render(CarouselTest, { defaultIndex: 2, hidden: true });
		await nextFrame();
		await screen.rerender({ hidden: false });
		await expectAt('s2');
	});

	it('takes the height of the current slide', async () => {
		const heights = [100, 180, 60];
		const list = heights.map((height, index) => ({ id: `s${index}`, height }));
		await render(CarouselTest, { slides: list, autoHeight: true });
		await atRest();
		expect(viewport().getBoundingClientRect().height).toBe(100);
		byTestId('next').click();
		await expect.poll(() => viewport().getBoundingClientRect().height).toBe(180);
		byTestId('next').click();
		await expect.poll(() => viewport().getBoundingClientRect().height).toBe(60);
	});

	it('shows each slide whole while the user holds the slides between two of them', async () => {
		const heights = [100, 180, 60];
		const list = heights.map((height, index) => ({ id: `s${index}`, height }));
		const height = () => viewport().getBoundingClientRect().height;
		await render(CarouselTest, { slides: list, autoHeight: true });
		await atRest();
		// Less than half of the way: the slide that comes in is higher.
		let at = await dragBy(-80);
		await expect.poll(height).toBe(180);
		await release(at);
		await expectAt('s0');
		await expect.poll(height).toBe(100);
		// The current slide is the higher one, and a shorter one comes in.
		byTestId('next').click();
		await expectAt('s1');
		at = await dragBy(-200);
		await expect.poll(height).toBe(180);
		await release(at);
		await expectAt('s2');
		await expect.poll(height).toBe(60);
	});

	it('keeps a slide whole in a press that stops a movement', async () => {
		const heights = [180, 100];
		const list = heights.map((height, index) => ({ id: `s${index}`, height }));
		await render(CarouselTest, { slides: list, autoHeight: true });
		await atRest();
		byTestId('next').click();
		await expect.poll(() => viewport().scrollLeft).toBeGreaterThan(10);
		const box = viewport().getBoundingClientRect();
		const at = { x: box.left + 150, y: box.top + 20, target: viewport() };
		pointer('pointerdown', at);
		await expect.poll(() => viewport().getBoundingClientRect().height).toBe(180);
		pointer('pointerup', at);
		await expectAt('s1');
		await expect.poll(() => viewport().getBoundingClientRect().height).toBe(100);
	});
});

describe('Carousel, when its slides change', () => {
	const list = (...ids: string[]) => ids.map((id) => ({ id }));

	it('keeps the current slide in place when slides come before it', async () => {
		const log = newLog();
		const screen = await render(CarouselTest, {
			log,
			slides: list('a', 'b', 'c'),
			defaultIndex: 1
		});
		await atRest();
		await screen.rerender({ slides: list('x', 'y', 'a', 'b', 'c') });
		await expect.poll(() => byTestId('status').textContent).toBe('4 of 5');
		// The new slides get their size before the next paint.
		await nextFrame();
		await nextFrame();
		expect(current()).toBe('b');
		expect(startOf('b')).toBe(0);
		expect(log.changes).toEqual([[3, 'items-change']]);
		await screen.rerender({ slides: list('b', 'c') });
		await expect.poll(() => byTestId('status').textContent).toBe('1 of 2');
		await atRest();
		expect(startOf('b')).toBe(0);
	});

	it('shows the next slide when the current one goes away, and the last one at the end', async () => {
		const screen = await render(CarouselTest, { slides: list('a', 'b', 'c'), defaultIndex: 1 });
		await atRest();
		await screen.rerender({ slides: list('a', 'c') });
		await expectAt('c');
		expect(byTestId('status').textContent).toBe('2 of 2');
		await screen.rerender({ slides: list('a') });
		await expectAt('a');
	});

	it('does not lose a movement when a slide comes before it', async () => {
		const screen = await render(CarouselTest, { slides: list('a', 'b', 'c'), defaultIndex: 1 });
		await atRest();
		byTestId('next').click();
		await nextFrame();
		await screen.rerender({ slides: list('x', 'a', 'b', 'c') });
		await expectAt('c');
		expect(byTestId('status').textContent).toBe('4 of 4');
	});
});

describe('Carousel in a loop', () => {
	it.each([
		[2, 1],
		[3, 1],
		[7, 2.5]
	])(
		'goes round in the two directions, with %i slides and %f in view',
		async (count, perView) => {
			await render(CarouselTest, { slides: count, slidesPerView: perView, loop: true, gap: 8 });
			await atRest();
			expect(byTestId('root').dataset.loop).toBe('true');
			for (const [button, direction] of [
				['previous', -1],
				['next', 1]
			] as const) {
				let index = 0;
				for (let step = 0; step < count + 1; step++) {
					byTestId(button).click();
					index = (index + direction + count) % count;
					await expectAt(`s${index}`);
					await atRest();
					// No hole: the slides fill the viewport, one after the other.
					const ids = Array.from(
						{ length: Math.ceil(perView) },
						(_, at) => `s${(index + at) % count}`
					);
					expect(inPort()).toEqual(ids);
				}
				byTestId(button === 'next' ? 'previous' : 'next').click();
				await expectAt('s0');
				await atRest();
			}
		},
		60_000
	);

	it('shows a slide before the first one, and has no hole in a movement', async () => {
		await render(CarouselTest, { slides: 6, slidesPerView: 1.5, align: 'center', loop: true });
		await atRest();
		expect(inPort()).toEqual(['s5', 's0', 's1']);
		byTestId('previous').click();
		for (let count = 0; count < 12; count++) {
			await nextFrame();
			const boxes = inPort().map((id) => [startOf(id), slide(id).getBoundingClientRect().width]);
			expect(boxes[0][0]).toBeLessThanOrEqual(1);
			expect(boxes.at(-1)![0] + boxes.at(-1)![1]).toBeGreaterThanOrEqual(299);
		}
		await expectAt('s5', 50);
	});

	it('does not order a long loop again for each slide that passes', async () => {
		const log = newLog();
		await render(CarouselTest, { log, slides: 60, loop: true, indicators: 'none' });
		await atRest();
		const orders = () => slides().map((element) => element.style.order);
		const first = orders();
		log.context!.scrollTo(3, { instant: true });
		await expectAt('s3');
		const placed = orders();
		byTestId('next').click();
		await expectAt('s4');
		await atRest();
		expect(orders()).toEqual(placed);
		expect(first.length).toBe(60);
		// Far from there, the slides come from the other side, with no hole.
		for (const index of [25, 50, 10]) {
			log.context!.scrollTo(index);
			await expectAt(`s${index}`);
			expect(inPort()).toEqual([`s${index}`]);
		}
	});

	it('takes the short way to a slide', async () => {
		const log = newLog();
		await render(CarouselTest, { log, slides: 6, loop: true });
		await atRest();
		const before = viewport().scrollLeft;
		log.context!.scrollTo(5);
		await expectAt('s5');
		await atRest();
		expect(viewport().scrollLeft).toBe(before - 300);
	});

	it('loops with slides of different sizes, and in a right-to-left page', async () => {
		const sizes = [180, 260, 120, 220, 300];
		const slides = sizes.map((size, index) => ({ id: `s${index}`, size }));
		await render(CarouselTest, { slides, loop: true, gap: 10, dir: 'rtl' });
		await atRest();
		byTestId('previous').click();
		await expectAt('s4');
		byTestId('previous').click();
		await expectAt('s3');
		for (const id of ['s4', 's0', 's1']) {
			byTestId('next').click();
			await expectAt(id);
		}
	});

	it('goes by pages', async () => {
		await render(CarouselTest, { slides: 6, slidesPerView: 2, moveBy: 'page', loop: true });
		await atRest();
		for (const id of ['s2', 's4', 's0']) {
			byTestId('next').click();
			await expectAt(id);
		}
		byTestId('previous').click();
		await expectAt('s4');
	});
});

describe('Carousel with stacked slides', () => {
	it('keeps the slides at one place, and gives each one its progress', async () => {
		await render(CarouselTest, { slides: 4, stacked: true, loop: true });
		await atRest();
		const progress = (id: string) =>
			Number(slide(id).style.getPropertyValue('--carousel-slide-progress'));
		const left = () => slides().map((element) => startOf(element.dataset.slide!));
		expect(left()).toEqual([0, 0, 0, 0]);
		expect(progress('s0')).toBe(0);
		expect(progress('s1')).toBe(1);
		for (const [button, id] of [
			['next', 's1'],
			['previous', 's0'],
			['previous', 's3']
		]) {
			byTestId(button).click();
			await nextFrame();
			await nextFrame();
			expect(left()).toEqual([0, 0, 0, 0]);
			await atRest();
			expect(current()).toBe(id);
			expect(progress(id)).toBe(0);
			// The slide on screen is the only one that takes a click or the focus.
			const usable = slides().filter((element) => !element.inert);
			expect(usable.map((element) => element.dataset.slide)).toEqual([id]);
		}
		// The slide after the current one paints above it, also over the end of the loop.
		expect(Number(slide('s0').style.order)).toBeGreaterThan(Number(slide('s3').style.order));
		expect(progress('s0')).toBe(1);
	});

	it.each([true, false])(
		'gives each slide of a loop the progress of its place in a drag (stacked: %s)',
		async (stacked) => {
			await render(CarouselTest, { slides: 6, loop: true, stacked, slideProgress: true });
			await atRest();
			// In the two directions: a slide goes to the other side on the way.
			for (const distance of [-200, 200]) {
				const at = await dragBy(distance, { steps: 12 });
				await nextFrame();
				// A slide out of the viewport keeps its last value, which is past 1 on the same side.
				const clamp = (value: number) => Math.min(1, Math.max(-1, value));
				const read = (element: HTMLElement) => ({
					order: Number(element.style.order),
					progress: Number(element.style.getPropertyValue('--carousel-slide-progress'))
				});
				const all = slides().map(read);
				const { order, progress } = read(slide(current()!));
				for (const other of all) {
					expect(clamp(other.progress)).toBeCloseTo(clamp(other.order - order + progress), 2);
				}
				await release(at);
				await atRest();
			}
		}
	);

	it('gives its progress to the root and to the slide triggers', async () => {
		await render(CarouselTest, { slides: 4, loop: true, progress: true });
		await atRest();
		const read = () => Number(byTestId('root').style.getPropertyValue('--carousel-progress'));
		// The value that CSS makes: the variable itself holds a formula.
		const marks = () =>
			[...document.querySelectorAll<HTMLElement>('[data-carousel-slide-trigger]')].map(
				(element) => {
					element.style.opacity = 'var(--carousel-current)';
					return Number(getComputedStyle(element).opacity);
				}
			);
		const expectMarks = (expected: number[]) =>
			marks().forEach((mark, index) => expect(mark).toBeCloseTo(expected[index], 2));
		expect(read()).toBe(0);
		expectMarks([1, 0, 0, 0]);
		let at = await dragBy(-75);
		expect(read()).toBe(0.25);
		expectMarks([0.75, 0.25, 0, 0]);
		await release(at);
		await atRest();
		// Back past the first slide: between the last one and the first one.
		at = await dragBy(75);
		expect(read()).toBe(3.75);
		expectMarks([0.75, 0, 0, 0.25]);
		await release(at);
		await atRest();
		expect(read()).toBe(0);
	});

	it('writes no progress that nobody asks for', async () => {
		await render(CarouselTest, { slides: 4 });
		await atRest();
		const style = vi.spyOn(byTestId('root').style, 'setProperty');
		await release(await dragBy(-200));
		await expectAt('s1');
		expect(style).not.toHaveBeenCalled();
		expect(byTestId('root').getAttribute('style')).toBeNull();
	});

	it('gives the progress to slides that move too', async () => {
		await render(CarouselTest, {
			slides: 7,
			slidesPerView: 3,
			align: 'center',
			slideProgress: true
		});
		await atRest();
		const read = () =>
			slides().map((item) => item.style.getPropertyValue('--carousel-slide-progress'));
		expect(read()).toEqual(['-1', '0', '1', '2', '3', '4', '5']);
		byTestId('next').click();
		await atRest();
		expect(read().slice(0, 5)).toEqual(['-2', '-1', '0', '1', '2']);
	});
});

describe('Carousel, for the keyboard and a screen reader', () => {
	it('has the roles and the names of a carousel', async () => {
		await render(CarouselTest, { slides: 3 });
		await atRest();
		const root = byTestId('root');
		expect(root.getAttribute('role')).toBe('region');
		expect(root.getAttribute('aria-roledescription')).toBe('carousel');
		expect(viewport().getAttribute('aria-live')).toBe('polite');
		expect(slide('s1').getAttribute('role')).toBe('group');
		expect(slide('s1').getAttribute('aria-roledescription')).toBe('slide');
		expect(slide('s1').getAttribute('aria-label')).toBe('2 of 3');
		expect(byTestId('next').getAttribute('aria-controls')).toBe(viewport().id);
		expect(await axeViolations()).toBe('');
	});

	it('moves with the arrows, Home and End, but not from a field in a slide', async () => {
		await render(CarouselTest, { controls: true });
		await atRest();
		// By the keyboard: Firefox decides on the focus ring when the focus comes.
		for (let count = 0; count < 6 && document.activeElement !== viewport(); count++) {
			await userEvent.keyboard('{Tab}');
		}
		await userEvent.keyboard('{ArrowRight}');
		await expectAt('s1');
		expect(viewport().dataset.focusVisible).toBe('true');
		expect(byTestId('root').dataset.focusWithin).toBe('true');
		await userEvent.keyboard('{End}');
		await expectAt('s4');
		await userEvent.keyboard('{Home}');
		await expectAt('s0');
		await userEvent.type(byTestId('input-s0'), 'ab{ArrowLeft}{ArrowRight}{End}');
		await atRest();
		expect(current()).toBe('s0');
		byTestId('link-s0').focus();
		await userEvent.keyboard('{ArrowRight}');
		await expectAt('s1');
	});

	it('keeps the slides out of the viewport out of the tab order', async () => {
		await render(CarouselTest, { controls: true, slides: 4, slidesPerView: 2 });
		await atRest();
		await expect
			.poll(() => slides().map((element) => element.inert))
			.toEqual([false, false, true, true]);
		viewport().focus();
		const visited: (string | undefined)[] = [];
		for (let count = 0; count < 5; count++) {
			await userEvent.keyboard('{Tab}');
			visited.push((document.activeElement as HTMLElement).dataset.testid);
		}
		// WebKit keeps the links out of the tab order, as Safari does.
		const inputs = visited.filter((id) => !id?.startsWith('link'));
		expect(inputs.slice(0, 3)).toEqual(['input-s0', 'input-s1', 'previous']);
		expect(visited).not.toContain('link-s2');
	});

	it('does not take the focus from a slide that goes out of the viewport', async () => {
		await render(CarouselTest, { controls: true });
		await atRest();
		const link = byTestId('link-s0');
		link.focus();
		await userEvent.keyboard('{ArrowRight}');
		await expectAt('s1');
		await atRest();
		expect(document.activeElement).toBe(link);
		byTestId('next').focus({ preventScroll: true });
		await expect.poll(() => slide('s0').inert).toBe(true);
	});

	it('goes to the content of a loop in the order of the screen, where the browser can', async () => {
		await render(CarouselTest, {
			loop: true,
			slidesPerView: 1.5,
			align: 'center',
			controls: true,
			indicators: 'none'
		});
		await atRest();
		expect(inPort()).toEqual(['s4', 's0', 's1']);
		const known = CSS.supports('reading-flow', 'flex-visual');
		viewport().focus();
		// Safari goes past the links, but each browser goes to the text fields.
		const seen: (string | undefined)[] = [];
		for (let press = 0; press < 6 && seen.length < 3; press++) {
			await userEvent.tab();
			const { testid } = (document.activeElement as HTMLElement).dataset;
			if (testid?.startsWith('input-')) seen.push(testid.slice(6));
		}
		expect(seen).toEqual(known ? ['s4', 's0', 's1'] : ['s0', 's1', 's4']);
	});

	it('makes the slide triggers tabs, and the slides their panels', async () => {
		await render(CarouselTest, { slides: 3, indicators: 'tabs' });
		await atRest();
		const tabs = [...byTestId('indicators').querySelectorAll<HTMLElement>('[role="tab"]')];
		expect(byTestId('indicators').getAttribute('role')).toBe('tablist');
		expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1, -1]);
		expect(tabs[0].getAttribute('aria-controls')).toBe(slide('s0').id);
		expect(slide('s0').getAttribute('role')).toBe('tabpanel');
		expect(slide('s0').hasAttribute('aria-roledescription')).toBe(false);
		expect(await axeViolations()).toBe('');
		tabs[0].focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(document.activeElement).toBe(tabs[1]);
		await expectAt('s1');
		await userEvent.keyboard('{End}');
		await expectAt('s2');
		await userEvent.keyboard('{ArrowRight}');
		await expectAt('s0');
		expect(tabs.map((tab) => tab.getAttribute('aria-selected'))).toEqual([
			'true',
			'false',
			'false'
		]);
	});
});
