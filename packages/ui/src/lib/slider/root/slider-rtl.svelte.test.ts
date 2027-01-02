import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { commands } from 'vitest/browser';
import SliderTest from './slider-test.svelte';

// What the user sees: the track is 200 px long, and the thumbs are 16 px wide.
const FIXTURE = 'src/lib/slider/root/slider-test.svelte';
const THUMB = 16;

let cleanup: (() => void) | null = null;
afterEach(() => {
	cleanup?.();
	cleanup = null;
	document.documentElement.removeAttribute('dir');
});

const box = (id: string) =>
	document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect();
/** The distance from the left edge of the track to the middle of each thumb. */
const thumbs = () =>
	Array.from(document.querySelectorAll('[data-slider-thumb]'), (thumb) => {
		const { left, width } = thumb.getBoundingClientRect();
		return Math.round(left + width / 2 - box('track').left);
	});
const fill = () => {
	const { left, right } = box('fill');
	return [left, right].map((edge) => Math.round(edge - box('track').left));
};
const paint = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));

describe('Slider, painted from right to left', () => {
	it('has the thumb at the end of its fill, before a press', async () => {
		await render(SliderTest, { defaultValue: 20, dir: 'rtl' });
		await paint();
		expect(fill()).toEqual([160, 200]);
		expect(thumbs()).toEqual([160]);
	});

	it('has the two thumbs of a range at the ends of the fill', async () => {
		await render(SliderTest, { defaultValue: [20, 60], dir: 'rtl' });
		await paint();
		expect(fill()).toEqual([80, 160]);
		expect(thumbs()).toEqual([160, 80]);
	});

	it('does not mirror a vertical slider', async () => {
		await render(SliderTest, { defaultValue: 20, orientation: 'vertical', dir: 'rtl' });
		await paint();
		const thumb = box('thumb-0');
		expect(Math.round(box('track').bottom - thumb.top - thumb.height / 2)).toBe(40);
		expect(thumbs()).toEqual([4]);
	});

	it.each(['the page', 'a parent'])('follows a direction that changes on %s', async (where) => {
		const { container } = await render(SliderTest, { defaultValue: 20 });
		const inner = container.querySelector<HTMLElement>('[dir]')!;
		if (where === 'the page') inner.removeAttribute('dir');
		const host = where === 'the page' ? document.documentElement : inner;
		await paint();
		expect(thumbs()).toEqual([40]);
		host.dir = 'rtl';
		await paint();
		expect(thumbs()).toEqual([160]);
		host.dir = 'ltr';
		await paint();
		expect(thumbs()).toEqual([40]);
	});

	it('is at its place in the HTML of the server, but for the centering', async () => {
		const props = { defaultValue: [20, 60], dir: 'rtl' as const };
		const target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, props);
		document.body.append(target);
		cleanup = () => target.remove();
		// The server does not know the direction, thus it cannot know the sign of the centering.
		const [first, second] = thumbs();
		expect(Math.abs(first - 160)).toBeLessThanOrEqual(THUMB);
		expect(Math.abs(second - 80)).toBeLessThanOrEqual(THUMB);

		// The rule that the README gives puts it at its exact place.
		const style = document.createElement('style');
		style.textContent =
			"[data-slider-thumb][data-orientation='horizontal']:dir(rtl) { translate: 50% -50% !important; }";
		document.head.append(style);
		expect(thumbs()).toEqual([160, 80]);

		const app = hydrate(SliderTest, { target, props });
		cleanup = () => {
			void unmount(app);
			target.remove();
			style.remove();
		};
		flushSync();
		await paint();
		expect(thumbs()).toEqual([160, 80]);
		style.remove();
		expect(thumbs()).toEqual([160, 80]);
	});
});
