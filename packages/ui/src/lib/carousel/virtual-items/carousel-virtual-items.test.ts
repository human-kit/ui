import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import CarouselTest from '../root/carousel-test.svelte';
import {
	atRest,
	byTestId,
	current,
	dragBy,
	expectAt,
	inPort,
	newLog,
	nextFrame,
	release,
	slide,
	slides,
	startOf,
	viewport
} from '../../test-utils/carousel.js';

const ids = () => slides().map((element) => element.dataset.slide);
const sized = (count: number) =>
	Array.from({ length: count }, (_, index) => ({
		id: `s${index}`,
		size: 80 + ((index * 53) % 170)
	}));

beforeEach(async () => {
	await userEvent.hover(document.body, { position: { x: 1, y: 1 } }).catch(() => {});
});

describe('Carousel.VirtualItems', () => {
	it('has only the slides near the viewport in the page', async () => {
		await render(CarouselTest, { virtual: true, slides: 10_000, indicators: 'none' });
		await atRest();
		expect(ids()).toEqual(['s0', 's1', 's2']);
		expect(byTestId('status').textContent).toBe('1 of 10000');
		byTestId('next').click();
		await expectAt('s1');
		await atRest();
		expect(ids()).toEqual(['s0', 's1', 's2', 's3']);
		expect(slide('s1').getAttribute('aria-label')).toBe('2 of 10000');
		expect(await axeViolations()).toBe('');
	});

	it('goes to a slide far away, also past the longest element of a browser', async () => {
		const log = newLog();
		await render(CarouselTest, {
			log,
			virtual: true,
			// 60 million pixels.
			slides: 200_000,
			indicators: 'none'
		});
		await atRest();
		log.context!.scrollTo(150_000);
		await expectAt('s150000');
		await atRest();
		expect(viewport().scrollWidth).toBeLessThanOrEqual(1_000_001);
		byTestId('next').click();
		await expectAt('s150001');
		log.context!.scrollTo(199_999);
		await expectAt('s199999');
		await atRest();
		expect(byTestId('next').getAttribute('aria-disabled')).toBe('true');
		// The scroll range ends with the last slide.
		expect(viewport().scrollWidth - viewport().clientWidth - viewport().scrollLeft).toBeLessThan(2);
		byTestId('previous').click();
		await expectAt('s199998');
		log.context!.scrollTo(0, { instant: true });
		await expectAt('s0');
		expect(viewport().scrollLeft).toBe(0);
		expect(slides().length).toBeLessThan(12);
	});

	it('starts at a slide far away', async () => {
		await render(CarouselTest, {
			virtual: true,
			slides: 10_000,
			defaultIndex: 7000,
			indicators: 'none'
		});
		expect(slides().length).toBeLessThan(12);
		await atRest();
		expect(startOf('s7000')).toBe(0);
	});

	it('measures slides of different sizes, and holds the one in view', async () => {
		const items = sized(500);
		await render(CarouselTest, { virtual: true, slides: items, gap: 10, indicators: 'none' });
		await atRest();
		const log = { at: 0 };
		for (const index of [1, 2, 3, 4]) {
			byTestId('next').click();
			await expectAt(`s${index}`);
			log.at = index;
		}
		byTestId('previous').click();
		await expectAt('s3');
		await atRest();
		// Each slide is next to the one before it.
		const order = inPort();
		for (let position = 1; position < order.length; position++) {
			const before = slide(order[position - 1]).getBoundingClientRect();
			expect(slide(order[position]).getBoundingClientRect().left - before.right).toBeCloseTo(10, 0);
		}
	});

	it('goes back over slides that it never measured, without a jump', async () => {
		const log = newLog();
		await render(CarouselTest, { log, virtual: true, slides: sized(500), indicators: 'none' });
		await atRest();
		log.context!.scrollTo(250, { instant: true });
		await expectAt('s250');
		await atRest();
		for (const index of [249, 248, 247, 246]) {
			byTestId('previous').click();
			await expectAt(`s${index}`);
		}
		expect(slides().length).toBeLessThan(24);
	});

	it('goes round a loop of measured slides, in a right-to-left page', async () => {
		await render(CarouselTest, {
			virtual: true,
			loop: true,
			slides: sized(40),
			gap: 8,
			dir: 'rtl',
			indicators: 'none'
		});
		await atRest();
		for (const id of ['s39', 's38', 's37']) {
			byTestId('previous').click();
			await expectAt(id);
		}
		for (const id of ['s38', 's39', 's0', 's1']) {
			byTestId('next').click();
			await expectAt(id);
		}
	});

	it('shows a slide more than one time never, in a loop of few slides', async () => {
		await render(CarouselTest, { virtual: true, loop: true, slides: 4 });
		await atRest();
		for (let step = 1; step < 7; step++) {
			byTestId('next').click();
			await expectAt(`s${step % 4}`);
			expect(new Set(ids()).size).toBe(ids().length);
		}
	});

	it('follows a drag over many slides, and the wheel', async () => {
		await render(CarouselTest, {
			virtual: true,
			slides: 1000,
			slidesPerView: 3,
			indicators: 'none'
		});
		await atRest();
		await release(await dragBy(-900, { steps: 12 }));
		await expectAt('s9');
		await atRest();
		// Not smooth: WebKit stops the smooth scroll of a script when the slides change.
		viewport().scrollBy({ left: 500, behavior: 'instant' });
		await expectAt('s14');
		await atRest();
		expect(inPort()).toEqual(['s14', 's15', 's16']);
	});

	it('scrolls on the vertical axis', async () => {
		await render(CarouselTest, {
			virtual: true,
			slides: 1000,
			orientation: 'vertical',
			slidesPerView: 2,
			indicators: 'none'
		});
		await atRest();
		byTestId('next').click();
		await expectAt('s1');
		expect(slide('s1').offsetHeight).toBe(100);
	});

	it('keeps the slide with the focus in the page until the focus leaves', async () => {
		const log = newLog();
		await render(CarouselTest, {
			log,
			virtual: true,
			slides: 1000,
			controls: true,
			indicators: 'none'
		});
		await atRest();
		const link = byTestId('link-s0');
		link.focus();
		// WebKit scrolls to an element with a new focus in the next frame.
		await atRest();
		log.context!.scrollTo(500, { instant: true });
		await expectAt('s500');
		await atRest();
		expect(document.activeElement).toBe(link);
		expect(ids()).toEqual(['s0', 's498', 's499', 's500', 's501', 's502']);
		await userEvent.keyboard('{ArrowRight}');
		await expectAt('s501');
		expect(document.activeElement).toBe(link);
		// Tab goes to the slide in view: the held slide comes first in the page.
		log.context!.scrollTo(0);
		await expectAt('s0');
		await atRest();
		expect(document.activeElement).toBe(link);
		log.context!.scrollTo(500, { instant: true });
		byTestId('next').focus({ preventScroll: true });
		await expect.poll(() => ids().includes('s0')).toBe(false);
	});

	it('keeps the current slide when items come before it or go away', async () => {
		const log = newLog();
		const list = (from: number, to: number) =>
			Array.from({ length: to - from }, (_, index) => ({ id: `k${from + index}` }));
		const screen = await render(CarouselTest, {
			log,
			virtual: true,
			slides: list(100, 600),
			defaultIndex: 50,
			indicators: 'none'
		});
		await atRest();
		expect(current()).toBe('k150');
		await screen.rerender({ slides: list(0, 600) });
		await expectAt('k150');
		expect(byTestId('status').textContent).toBe('151 of 600');
		expect(log.changes).toEqual([[150, 'items-change']]);
		await screen.rerender({ slides: list(200, 210) });
		await expect.poll(() => byTestId('status').textContent).toBe('10 of 10');
		await expectAt('k209');
		await screen.rerender({ slides: [] });
		await expect.poll(() => slides().length).toBe(0);
		await screen.rerender({ slides: list(0, 3) });
		await expect.poll(() => slides().length).toBeGreaterThan(0);
		await atRest();
		expect(inPort().length).toBe(1);
	});

	it('takes the estimate of a slide, and the overscan', async () => {
		const estimateSize = vi.fn((item: { size?: number }) => item.size!);
		await render(CarouselTest, {
			virtual: true,
			slides: sized(300),
			estimateSize,
			overscan: 5,
			defaultIndex: 100,
			indicators: 'none'
		});
		await atRest();
		expect(startOf('s100')).toBe(0);
		expect(estimateSize).toHaveBeenCalled();
		expect(ids()[0]).toBe('s95');
	});

	it('gives the progress and the snap targets to stacked slides', async () => {
		await render(CarouselTest, { virtual: true, slides: 1000, stacked: true, indicators: 'none' });
		await atRest();
		byTestId('next').click();
		await nextFrame();
		await nextFrame();
		expect(startOf('s0')).toBe(0);
		expect(startOf('s1')).toBe(0);
		await atRest();
		expect(current()).toBe('s1');
		expect(slide('s1').style.getPropertyValue('--carousel-slide-progress')).toBe('0');
	});

	it('shows no error of the resize observer during a scroll', async () => {
		const errors: string[] = [];
		const onError = (event: ErrorEvent) => errors.push(event.message);
		window.addEventListener('error', onError);
		await render(CarouselTest, { virtual: true, slides: sized(400), indicators: 'none' });
		await atRest();
		viewport().scrollBy({ left: 3000, behavior: 'smooth' });
		await expect.poll(() => current()).not.toBe('s0');
		await atRest();
		window.removeEventListener('error', onError);
		expect(errors).toEqual([]);
	});
});
