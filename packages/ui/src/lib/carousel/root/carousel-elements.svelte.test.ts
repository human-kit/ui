import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import CarouselElementsTest from './carousel-elements-test.svelte';
import CarouselRestTest from './carousel-rest-test.svelte';

const PARTS = [
	'root',
	'autoplay',
	'viewport',
	'item',
	'previous',
	'next',
	'slide-triggers',
	'slide-trigger',
	'status'
];

describe('the element of a part, through a component of the consumer', () => {
	it.each([undefined, null])('comes for a binding that starts as %s', async (first) => {
		const elements = $state(
			Object.fromEntries(PARTS.map((name) => [name, first as HTMLElement | null | undefined]))
		);
		const screen = await render(CarouselElementsTest, { elements });
		for (const name of PARTS) {
			expect(elements[name], name).toBeInstanceOf(HTMLElement);
			expect(elements[name]!.hasAttribute(`data-carousel-${name}`), name).toBe(true);
		}
		await screen.unmount();
		for (const name of PARTS) expect(elements[name], name).toBeNull();
	});

	// Svelte gives the value of a prop again when the props of the parent change. A part that
	// nothing binds then loses what it wrote to the prop, unless it keeps it.
	it('stays in the part when other props change', async () => {
		const screen = await render(CarouselRestTest, { version: 1 });
		await screen.rerender({ version: 2 });
		const viewport = screen.container.querySelector('[data-carousel-viewport]')!;
		const strip = screen.container.querySelector('[data-carousel-slide-triggers]')!;
		expect(viewport.getAttribute('data-version')).toBe('2');
		for (let step = 0; step < 4; step++) {
			screen.container.querySelector<HTMLElement>('[data-carousel-next]')!.click();
		}
		await expect.poll(() => viewport.scrollLeft).toBeGreaterThan(0);
		await expect.poll(() => strip.scrollLeft).toBeGreaterThan(0);
	});
});
