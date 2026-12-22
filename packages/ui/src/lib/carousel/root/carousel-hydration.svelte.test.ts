import { flushSync, hydrate, unmount, type ComponentProps } from 'svelte';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';
import CarouselTest from './carousel-test.svelte';
import {
	atRest,
	byTestId,
	current,
	inPort,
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
		for (const element of elements) expect(element.isConnected).toBe(true);
		const next = byTestId('next');
		const last = next.getAttribute('aria-disabled') === 'true';
		(last ? byTestId('previous') : next).click();
		await atRest();
		expect(picture()).not.toEqual(before);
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
