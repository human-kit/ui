// @vitest-environment node

import type { ComponentProps } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import CarouselTest from './carousel-test.svelte';

/** The opening tag of each slide, by its name. */
function tags(body: string) {
	return new Map(
		[...body.matchAll(/<div [^>]*data-slide="(\w+)"[^>]*>/g)].map(([tag, id]) => [id, tag])
	);
}
const attribute = (tag: string, name: string) => tag.match(new RegExp(` ${name}="([^"]*)"`))?.[1];

describe('Carousel SSR', () => {
	it('gives the slides their size, and lets the browser scroll them', () => {
		const { body } = render(CarouselTest, { props: { slidesPerView: 1.5, gap: 12 } });
		const viewport = body.match(/<div [^>]*data-testid="viewport"[^>]*>/)![0];
		expect(viewport).toContain('overflow:auto hidden');
		expect(viewport).toContain('scroll-snap-type:x mandatory');
		expect(viewport).toContain('tabindex="0"');
		expect(body).toContain('--carousel-slides-per-view:1.5;--carousel-gap:12px');
		const slides = tags(body);
		expect(slides.size).toBe(5);
		for (const tag of slides.values()) {
			// Without a script, a keyboard user must be able to use each slide.
			expect(attribute(tag, 'inert')).toBeUndefined();
			expect(tag).toContain('flex:0 0 var(--carousel-slide-size');
		}
		expect(attribute(slides.get('s0')!, 'data-current')).toBe('true');
	});

	it('leaves the variables that no prop gives to the CSS of the page', () => {
		const root = render(CarouselTest, {}).body.match(/<div [^>]*data-carousel-root[^>]*>/)![0];
		expect(root).not.toContain('--carousel-');
	});

	it('tells which edges have more slides', () => {
		const flags = (props: ComponentProps<typeof CarouselTest>) => {
			const root = render(CarouselTest, { props }).body.match(
				/<div [^>]*data-carousel-root[^>]*>/
			)![0];
			return [...root.matchAll(/ data-(has-overflow-\w|overflow-\w-\w+)=/g)].map(
				([, name]) => name
			);
		};
		const all = ['has-overflow-x', 'overflow-x-start', 'overflow-x-end'];
		expect(flags({ count: 5 })).toEqual(['has-overflow-x', 'overflow-x-end']);
		expect(flags({ count: 5, defaultIndex: 4 })).toEqual(['has-overflow-x', 'overflow-x-start']);
		expect(flags({ count: 5, loop: true })).toEqual(all);
		expect(flags({ count: 5, slidesPerView: 5 })).toEqual([]);
		// Without the number of slides, the controls show.
		expect(flags({})).toEqual(['has-overflow-x', 'overflow-x-end']);
		expect(flags({ count: 5, orientation: 'vertical' })).toEqual([
			'has-overflow-y',
			'overflow-y-end'
		]);
	});

	it('has a trigger for each slide that comes after the triggers', () => {
		const { body } = render(CarouselTest, { props: { indicatorsFirst: true } });
		expect(body.match(/data-carousel-slide-trigger=/g)).toHaveLength(5);
		const slides = tags(body);
		expect(slides.size).toBe(5);
		expect(attribute(slides.get('s4')!, 'data-index')).toBe('4');
		expect(attribute(slides.get('s4')!, 'aria-label')).toBe('5 of 5');
	});

	it('shows that the autoplay waits, until the script runs', () => {
		const root = (props: ComponentProps<typeof CarouselTest>) =>
			render(CarouselTest, { props }).body.match(/<div [^>]*data-carousel-root[^>]*>/)![0];
		for (const count of [undefined, 5]) {
			const tag = root({ count, autoplay: { interval: 4000 } });
			expect(tag).toContain('data-waiting="true"');
			expect(tag).toContain('--carousel-autoplay-interval:4000ms');
		}
		expect(root({ autoplay: { defaultPlaying: false } })).not.toContain('data-waiting');
		expect(root({ slides: 1, autoplay: {} })).not.toContain('data-waiting');
	});

	it('gives the first progress', () => {
		const { body } = render(CarouselTest, {
			props: { count: 5, defaultIndex: 2, progress: true }
		});
		expect(body).toContain('--carousel-progress:2');
	});

	it('shows the first index with a margin, not with a script', () => {
		const slides = tags(render(CarouselTest, { props: { defaultIndex: 2 } }).body);
		expect(slides.get('s0')).toContain('margin-inline-start:calc(-2*');
		expect(slides.get('s1')).not.toContain('margin-inline-start');
	});

	it('takes the index of the parent, and marks its stop', () => {
		const marked = (props: ComponentProps<typeof CarouselTest>) => {
			const { body } = render(CarouselTest, { props });
			const current = [...tags(body)].filter(([, tag]) => tag.includes('data-current'));
			const trigger = body.match(/data-carousel-slide-trigger="(\d)" data-current/)?.[1];
			return [
				current.map(([id]) => id).join(),
				trigger,
				body.replace(/<!--.*?-->/g, '').match(/>(\d of \d)<\/span>/)?.[1]
			];
		};
		expect(marked({ index: 2, count: 5 })).toEqual(['s2', '2', '3 of 5']);
		expect(marked({ index: 4, count: 5, slidesPerView: 3 })).toEqual(['s2', '2', '3 of 5']);
	});

	it('names the slides and the buttons when it knows the number of slides', () => {
		const { body } = render(CarouselTest, { props: { count: 5, loop: true, align: 'center' } });
		const slides = tags(body);
		expect(attribute(slides.get('s1')!, 'aria-label')).toBe('2 of 5');
		// The last slides come before the first one.
		expect(slides.get('s4')).toContain('order:-1');
		expect(body.match(/data-carousel-slide-trigger="/g)?.length).toBe(5);
	});

	it('renders only the first slides of a long list', () => {
		const { body } = render(CarouselTest, {
			props: { virtual: true, slides: 10_000, defaultIndex: 5000, indicators: 'none' }
		});
		expect([...tags(body).keys()]).toEqual(['s4998', 's4999', 's5000', 's5001', 's5002']);
		expect(body).toContain('5001 of 10000');
		expect(attribute(tags(body).get('s5000')!, 'aria-label')).toBe('5001 of 10000');
	});

	it('gives the panels an id that its tabs name', () => {
		const { body } = render(CarouselTest, { props: { count: 5, indicators: 'tabs' } });
		expect(body).toContain('role="tablist"');
		expect(body.match(/role="tab"/g)?.length).toBe(5);
	});
});
