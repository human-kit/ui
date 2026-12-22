import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import CarouselElementsTest from './carousel-elements-test.svelte';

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
});
