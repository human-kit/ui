import { flushSync, hydrate, unmount, type ComponentProps } from 'svelte';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';
import CarouselTest from './carousel-test.svelte';
import {
	atRest,
	byTestId,
	current,
	inPort,
	slide,
	slides,
	startOf,
	viewport
} from '../../test-utils/carousel.js';

const FIXTURE = 'src/lib/carousel/root/carousel-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

// The first render on the server compiles each part, which can take a long time.
beforeAll(async () => void (await commands.renderOnServer(FIXTURE, {})), 240_000);

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = target = null;
});

async function server(props: ComponentProps<typeof CarouselTest>) {
	target = document.createElement('div');
	target.innerHTML = await commands.renderOnServer(FIXTURE, props);
	document.body.append(target);
	return target;
}

function start(props: ComponentProps<typeof CarouselTest>) {
	const warn = vi.spyOn(console, 'warn');
	const error = vi.spyOn(console, 'error');
	try {
		app = hydrate(CarouselTest, { target: target!, props });
		flushSync();
		expect(warn).not.toHaveBeenCalled();
		expect(error).not.toHaveBeenCalled();
	} finally {
		warn.mockRestore();
		error.mockRestore();
	}
}

/** Where each slide in the viewport is on the screen. */
const picture = () => inPort().map((id) => [id, startOf(id)]);

describe('Carousel, hydrated', () => {
	it.each<[string, ComponentProps<typeof CarouselTest>]>([
		['a plain carousel', {}],
		['a part of the next slide', { slidesPerView: 1.4, gap: 10 }],
		['a first index', { defaultIndex: 2, gap: 10 }],
		['an index of the parent', { index: 2, gap: 10 }],
		['an index after the last stop', { index: 4, count: 5, slidesPerView: 3 }],
		[
			'a last index in the center',
			{ count: 5, defaultIndex: 4, slidesPerView: 3, align: 'center' }
		],
		['a loop', { loop: true, count: 5, slidesPerView: 1.5, align: 'center' }],
		['a loop with a first index', { loop: true, count: 5, defaultIndex: 4, slidesPerView: 2 }],
		['a right-to-left page', { dir: 'rtl', defaultIndex: 1, slidesPerView: 2 }],
		['a virtual list', { virtual: true, slides: 1000, defaultIndex: 400, indicators: 'none' }],
		[
			'a virtual loop',
			{ virtual: true, slides: 1000, loop: true, align: 'center', slidesPerView: 1.5 }
		]
	])('keeps the picture and the elements of the server, for %s', async (_, props) => {
		await server(props);
		const before = picture();
		const elements = slides();
		expect(before.length).toBeGreaterThan(0);
		start(props);
		await atRest();
		expect(picture()).toEqual(before);
		expect(slides().filter((slide) => slide.hasAttribute('data-current')).length).toBe(1);
		for (const element of elements) expect(element.isConnected).toBe(true);
		const next = byTestId('next');
		const last = next.getAttribute('aria-disabled') === 'true';
		(last ? byTestId('previous') : next).click();
		await atRest();
		expect(picture()).not.toEqual(before);
	});

	const heights = [80, 140, 60, 200, 90].map((height, id) => ({ id: `s${id}`, height }));

	it.each<[string, string, string[]]>([
		['the prop', '', ['s0', 's1']],
		['CSS', '--carousel-slides-per-view:3', ['s0', 's1', 's2']]
	])(
		'has its height before the script runs, for a number of slides from %s',
		async (_, css, seen) => {
			const props = {
				slides: heights,
				count: 5,
				autoHeight: true,
				slidesPerView: css ? undefined : 2,
				viewportStyle: css
			};
			await server(props);
			const sizes = () => seen.map((id) => slide(id).offsetHeight);
			const own = heights.slice(0, seen.length).map(({ height }) => height);
			expect(sizes()).toEqual(own);
			expect(viewport().offsetHeight).toBe(140);
			start(props);
			await atRest();
			expect(sizes()).toEqual(own);
			expect(viewport().offsetHeight).toBe(140);
		}
	);

	it('shows each slide whole in a page without scripts', async () => {
		const body = await commands.renderOnServer(FIXTURE, { slides: heights, autoHeight: true });
		const frame = document.createElement('iframe');
		// No `allow-scripts`: the page then has its `noscript` content.
		frame.setAttribute('sandbox', 'allow-same-origin');
		frame.srcdoc = body;
		document.body.append(frame);
		try {
			await new Promise((resolve) => (frame.onload = resolve));
			const all = [...frame.contentDocument!.querySelectorAll<HTMLElement>('[data-slide]')];
			expect(all.map((element) => element.offsetHeight)).toEqual(
				heights.map(({ height }) => height)
			);
		} finally {
			frame.remove();
		}
	});

	it('corrects what the server cannot know before the first paint of the script', async () => {
		const props = { count: 5, viewportStyle: '--carousel-slides-per-view:3' };
		await server(props);
		expect(document.querySelectorAll('[data-carousel-slide-trigger]').length).toBe(5);
		start(props);
		// The observer of the sizes runs after the callbacks of a frame, and before its paint.
		await new Promise<void>((resolve) =>
			requestAnimationFrame(() => {
				const channel = new MessageChannel();
				channel.port1.onmessage = () => resolve();
				channel.port2.postMessage(null);
			})
		);
		flushSync();
		expect(document.querySelectorAll('[data-carousel-slide-trigger]').length).toBe(3);
		expect(document.querySelectorAll('[data-slide][data-in-view]').length).toBe(3);
	});

	it('has the triggers that come before the slides, in each paint', async () => {
		const props = { indicatorsFirst: true, count: undefined };
		await server(props);
		const places = () =>
			[...document.querySelectorAll('[data-carousel-slide-trigger]')].map((trigger) =>
				JSON.stringify(trigger.getBoundingClientRect())
			);
		const before = places();
		expect(before.length).toBe(5);
		start(props);
		// No paint came between.
		expect(places()).toEqual(before);
		await atRest();
		expect(places()).toEqual(before);
	});

	it('goes from an autoplay that waits to one that runs', async () => {
		const props = { autoplay: { interval: 60_000 } };
		await server(props);
		const root = byTestId('root');
		expect(root.hasAttribute('data-waiting')).toBe(true);
		start(props);
		await expect.poll(() => root.hasAttribute('data-rotating')).toBe(true);
		expect(root.hasAttribute('data-waiting')).toBe(false);
	});

	it('takes back the edges that the server guessed', async () => {
		const props = { slides: 2, viewportStyle: '--carousel-slides-per-view:3' };
		await server(props);
		const root = byTestId('root');
		expect(root.hasAttribute('data-overflow-x-end')).toBe(true);
		start(props);
		await atRest();
		await expect.poll(() => root.hasAttribute('data-overflow-x-end')).toBe(false);
		expect(root.hasAttribute('data-has-overflow-x')).toBe(false);
	});

	it('does not move a loop by the part of a pixel', async () => {
		const props = {
			loop: true,
			count: 5,
			slidesPerView: 1.5,
			align: 'center',
			width: 301
		} as const;
		await server(props);
		const left = () => slide('s0').getBoundingClientRect().left;
		const before = left();
		start(props);
		await atRest();
		expect(Math.abs(left() - before)).toBeLessThan(0.05);
	});

	it('scrolls before the script runs, and goes on from there', async () => {
		await server({});
		viewport().scrollTo({ left: 600, behavior: 'instant' });
		expect(startOf('s2')).toBe(0);
		start({});
		await atRest();
		await expect.poll(() => current()).toBe('s2');
		expect(startOf('s2')).toBe(0);
	});
});
