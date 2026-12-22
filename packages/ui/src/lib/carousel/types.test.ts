import type { ComponentProps } from 'svelte';
import { describe, expect, it } from 'vitest';
import { Carousel, type CarouselContext, type CarouselRootProps } from './index.js';
import type { CarouselVirtualItemsProps } from './types.js';

// The checks are in the types: `pnpm check` fails when an `@ts-expect-error` has no error.
describe('the types of Carousel', () => {
	it('accepts the options of the root', () => {
		const props: CarouselRootProps = {
			slidesPerView: 1.5,
			gap: '1rem',
			moveBy: 2,
			onChange: (index, { reason }) => void [index.toFixed(), reason === 'drag']
		};
		// @ts-expect-error the names are of the logical axis
		const align: CarouselRootProps = { align: 'left' };
		// @ts-expect-error a page, a slide, or a number
		const move: CarouselRootProps = { moveBy: 'view' };
		expect([props.moveBy, align.align, move.moveBy]).toEqual([2, 'left', 'view']);
	});

	it('gives the type of the items to the functions of a virtual list', () => {
		type Photo = { id: number; width: number };
		const props: Partial<CarouselVirtualItemsProps<Photo>> = {
			items: [{ id: 1, width: 200 }],
			estimateSize: (photo) => photo.width,
			// @ts-expect-error the field is not in the item
			getKey: (photo) => photo.name
		};
		expect(props.items?.length).toBe(1);
	});

	it('needs the index of a slide trigger, and gives no write access to the state', () => {
		// @ts-expect-error the index is not optional
		const indicator: ComponentProps<typeof Carousel.SlideTrigger> = {};
		const write = (context: CarouselContext) => {
			// @ts-expect-error `scrollTo` changes the index
			context.index = 2;
		};
		expect([indicator.index, typeof write]).toEqual([undefined, 'function']);
	});
});
