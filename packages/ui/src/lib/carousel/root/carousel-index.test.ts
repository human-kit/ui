import { tick, type ComponentProps } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import CarouselIndexTest from './carousel-index-test.svelte';
import { atRest, byTestId, dragBy, release, viewport } from '../../test-utils/carousel.js';

type Props = ComponentProps<typeof CarouselIndexTest>;

const COUNT = 9;

beforeEach(async () => {
	await userEvent.hover(document.body).catch(() => {});
	// Each movement of a control is instant for this user: the table has many of them.
	vi.spyOn(window, 'matchMedia').mockImplementation(
		(query) =>
			({
				matches: query.includes('reduce'),
				addEventListener() {},
				removeEventListener() {}
			}) as unknown as MediaQueryList
	);
});
afterEach(() => {
	vi.restoreAllMocks();
});

/** What each part tells about the current slide. */
function told() {
	const marks = (selector: string, name: string) =>
		[...document.querySelectorAll<HTMLElement>(`${selector}[data-current]`)].map(
			(element) => element.dataset[name]
		);
	return {
		slides: marks('[data-slide]', 'slide'),
		triggers: marks('[data-carousel-slide-trigger]', 'carouselSlideTrigger'),
		status: byTestId('status').textContent,
		bound: byTestId('bound').textContent,
		context: byTestId('context').textContent
	};
}

/** Expects all of the parts to tell the same index, with the slides at rest. */
async function expectIndex(index: number, way: string) {
	await expect
		.poll(() => byTestId('status').textContent, { message: way })
		.toBe(`${index + 1} of ${COUNT}`);
	await atRest();
	expect(told(), way).toEqual({
		slides: [`s${index}`],
		triggers: [`${index}`],
		status: `${index + 1} of ${COUNT}`,
		bound: `${index}`,
		context: `${index}`
	});
}

const trigger = (index: number) =>
	document.querySelector<HTMLElement>(`[data-carousel-slide-trigger="${index}"]`)!;

async function press(key: string) {
	viewport().focus();
	await userEvent.keyboard(`{${key}}`);
}

/** Puts the slides at an offset, as a finger does. The browser then snaps. */
function swipeTo(offset: number) {
	const port = viewport();
	const vertical = port.dataset.orientation === 'vertical';
	port.scrollTo({ [vertical ? 'top' : 'left']: offset, behavior: 'instant' });
}

const layouts: [name: string, props: Props, stops: number[]][] = [
	['one slide', {}, [0, 1, 2, 3, 4, 5, 6, 7, 8]],
	['three slides', { slidesPerView: 3 }, [0, 1, 2, 3, 4, 5, 6]],
	['three slides, center', { slidesPerView: 3, align: 'center' }, [0, 2, 3, 4, 5, 6, 7]],
	['three slides, end', { slidesPerView: 3, align: 'end' }, [0, 3, 4, 5, 6, 7, 8]],
	['two and a half slides', { slidesPerView: 2.5 }, [0, 1, 2, 3, 4, 5, 6, 7]],
	['pages', { slidesPerView: 3, moveBy: 'page' }, [0, 3, 6]],
	['pages that do not fit', { slidesPerView: 2, moveBy: 'page' }, [0, 2, 4, 6, 8]],
	['two at a time', { slidesPerView: 3, moveBy: 2 }, [0, 2, 4, 6]],
	['vertical', { slidesPerView: 2, orientation: 'vertical' }, [0, 1, 2, 3, 4, 5, 6, 7]],
	['right to left', { slidesPerView: 3, dir: 'rtl' }, [0, 1, 2, 3, 4, 5, 6]],
	['controlled', { slidesPerView: 3, controlledIndex: true }, [0, 1, 2, 3, 4, 5, 6]]
];

const cases = layouts.flatMap(([name, props, stops]) =>
	[false, true].map((virtual): [string, Props, number[]] => [
		virtual ? `${name}, virtual` : name,
		{ ...props, virtual },
		stops
	])
);

describe('Carousel, its current index', () => {
	it.each(cases)('is the last stop on each way to the end: %s', async (_, props, stops) => {
		await render(CarouselIndexTest, props);
		await atRest();
		const last = stops.at(-1)!;
		const before = stops.at(-2)!;
		const rtl = props.dir === 'rtl';
		const vertical = props.orientation === 'vertical';
		const [back, forward] = vertical
			? ['ArrowUp', 'ArrowDown']
			: rtl
				? ['ArrowRight', 'ArrowLeft']
				: ['ArrowLeft', 'ArrowRight'];
		const sign = rtl ? 1 : -1;
		const ends: [string, () => unknown][] = [
			[
				'Next',
				async () => {
					for (let count = 0; count < COUNT; count++) {
						byTestId('next').click();
						// A controlled carousel waits for its parent.
						await tick();
						await tick();
					}
				}
			],
			[
				'arrow keys',
				async () => {
					for (let count = 0; count < COUNT; count++) await press(forward);
				}
			],
			['End', () => press('End')],
			['the trigger of the last slide', () => trigger(COUNT - 1).click()],
			['the trigger of the last stop', () => trigger(last).click()],
			['scrollTo', () => byTestId('scroll-to-last').click()],
			['the index of the parent', () => byTestId('set-last').click()],
			['a scroll', () => swipeTo(rtl ? -1e5 : 1e5)],
			[
				'a drag',
				async () => {
					const distance = 3000 * sign;
					const to = vertical ? await dragBy(0, { y: distance }) : await dragBy(distance);
					await release(to);
				}
			]
		];
		for (const [way, go] of ends) {
			await go();
			await expectIndex(last, way);
			expect(byTestId('next').getAttribute('aria-disabled'), way).toBe('true');
			// The way back starts from the same place.
			await press(back);
			await expectIndex(before, `${way}, then back`);
			await press('Home');
			await expectIndex(0, `${way}, then Home`);
		}
	});

	it.each<[string, Props, number[]]>([
		['one slide', {}, [0, 1, 2, 3, 4, 5, 6, 7, 8]],
		['three slides', { slidesPerView: 3 }, [0, 1, 2, 3, 4, 5, 6, 7, 8]],
		['center', { slidesPerView: 3, align: 'center' }, [0, 1, 2, 3, 4, 5, 6, 7, 8]],
		['end', { slidesPerView: 3, align: 'end' }, [0, 1, 2, 3, 4, 5, 6, 7, 8]],
		['pages', { slidesPerView: 3, moveBy: 'page' }, [0, 3, 6]],
		['three slides, virtual', { slidesPerView: 3, virtual: true }, [0, 1, 2, 3, 4, 5, 6, 7, 8]],
		['pages, virtual', { slidesPerView: 3, moveBy: 'page', virtual: true }, [0, 3, 6]]
	])('is the last stop of a loop on each way: %s', async (_, props, stops) => {
		await render(CarouselIndexTest, { ...props, loop: true });
		await atRest();
		const last = stops.at(-1)!;
		const ends: [string, () => unknown][] = [
			['Previous', () => byTestId('previous').click()],
			['an arrow key', () => press('ArrowLeft')],
			['End', () => press('End')],
			['the trigger of the last slide', () => trigger(COUNT - 1).click()],
			['scrollTo', () => byTestId('scroll-to-last').click()],
			['the index of the parent', () => byTestId('set-last').click()]
		];
		for (const [way, go] of ends) {
			await go();
			await expectIndex(last, way);
			await press('ArrowRight');
			await expectIndex(0, `${way}, then forward`);
		}
	});

	it.each([false, true])('starts at the stop of the first index, virtual: %s', async (virtual) => {
		await render(CarouselIndexTest, { slidesPerView: 3, first: 8, virtual });
		await expectIndex(6, 'the first layout');
		byTestId('set-last').click();
		await expectIndex(6, 'the same index again');
	});

	it('is the first slide of a page for each slide of it', async () => {
		await render(CarouselIndexTest, { slidesPerView: 3, moveBy: 'page' });
		await atRest();
		for (const [index, stop] of [
			[4, 3],
			[8, 6],
			[5, 3],
			[2, 0]
		]) {
			trigger(index).click();
			await expectIndex(stop, `slide ${index}`);
		}
	});

	it('follows the stops of a new layout, and comes back with the old one', async () => {
		const screen = await render(CarouselIndexTest, { slidesPerView: 1 });
		await atRest();
		await press('End');
		await expectIndex(8, 'one slide');
		await screen.rerender({ slidesPerView: 3 });
		await expectIndex(6, 'three slides');
		await screen.rerender({ slidesPerView: 1 });
		await expectIndex(8, 'one slide again');
		expect(byTestId('reasons').textContent).toBe('keyboard layout-change layout-change');
	});
});
