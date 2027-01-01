import { tick } from 'svelte';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { byTestId, center, firePointer, order, startDrag } from '../../test-utils/sortable.js';
import { getLayoutRect, type SortableRect } from './sortable-utils.js';
import SortableTest from './sortable-test.svelte';

// The items of the harness are 40px high, with a gap of 8px.
const STEP = 48;

function expectRect(actual: SortableRect, expected: SortableRect, digits = 1) {
	for (const key of ['left', 'top', 'right', 'bottom', 'width', 'height'] as const) {
		expect(actual[key]).toBeCloseTo(expected[key], digits);
	}
}

/** Holds an animation of `transform` at its first frame, as a settle animation starts. */
function hold(element: HTMLElement, transform: string): Animation {
	const animation = element.animate([{ transform }, { transform: 'none' }], { duration: 10_000 });
	animation.pause();
	animation.currentTime = 0;
	return animation;
}

/** A point at 3/4 of the height of a rect: a drop there lands after it. */
function lowIn(rect: DOMRect) {
	return { x: rect.left + rect.width / 2, y: rect.top + rect.height * 0.75 };
}

beforeEach(async () => {
	await userEvent.hover(document.body, { position: { x: 1, y: 1 } }).catch(() => {});
});

describe('getLayoutRect', () => {
	let host: HTMLDivElement;
	let box: HTMLDivElement;
	let plain: DOMRect;

	beforeEach(() => {
		host = document.createElement('div');
		host.style.cssText = 'position: absolute; left: 40px; top: 60px;';
		box = document.createElement('div');
		box.style.cssText = 'width: 100px; height: 50px; margin-left: 30px;';
		host.append(box);
		document.body.append(host);
		plain = box.getBoundingClientRect();
	});

	afterEach(() => host.remove());

	it('gives the rect of the screen when the element has no transform', () => {
		expectRect(getLayoutRect(box), plain, 3);
		box.style.transform = 'translateY(0px)';
		expectRect(getLayoutRect(box), plain, 3);
	});

	it('takes away a translation, a scale and a turn of transform, about any origin', () => {
		const cases = [
			{ transform: 'translate(25px, -12.5px)' },
			{ transform: 'scale(1.5)' },
			{ transform: 'scale(0.5, 2)', transformOrigin: '0 0' },
			{ transform: 'rotate(30deg) translateX(10px)', transformOrigin: '10% 80%' },
			{ transform: 'scaleX(-1) translateY(5px)' },
			{ transform: 'translate(10%, -20%)' },
			{ transform: 'matrix3d(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 12, -8, 0, 1)' }
		];
		for (const style of cases) {
			box.removeAttribute('style');
			box.style.cssText = 'width: 100px; height: 50px; margin-left: 30px;';
			Object.assign(box.style, style);
			expect(box.getBoundingClientRect().toJSON()).not.toEqual(plain.toJSON());
			expectRect(getLayoutRect(box), plain);
		}
	});

	it('takes away the frame of a running animation', () => {
		const animation = box.animate(
			[{ transform: 'translate(80px, 40px) scale(1.3)' }, { transform: 'none' }],
			{ duration: 10_000 }
		);
		animation.pause();
		animation.currentTime = 2_500;
		expect(box.getBoundingClientRect().left).not.toBeCloseTo(plain.left, 0);
		expectRect(getLayoutRect(box), plain);
		animation.cancel();
	});

	it('takes the size from the box for a turn of 45 degrees', () => {
		box.style.transform = 'rotate(45deg)';
		expectRect(getLayoutRect(box), plain);
	});

	it('keeps a transform on an element around it, and the translate property', () => {
		host.style.transform = 'translateX(20px)';
		box.style.transform = 'translateY(30px)';
		box.style.translate = '0 5px';
		const rect = getLayoutRect(box);
		expect(rect.left).toBeCloseTo(plain.left + 20, 1);
		expect(rect.top).toBeCloseTo(plain.top + 5, 1);
	});
});

describe('Sortable measure', () => {
	it('finds the target at the place of an item that still runs an animation', async () => {
		await render(SortableTest);

		const c = byTestId('item-c');
		const layout = c.getBoundingClientRect();
		// A settle animation from a place far below.
		const animation = hold(c, 'translateY(200px)');

		const item = byTestId('item-a');
		const point = lowIn(layout);
		await startDrag(item, point);
		firePointer(item, 'pointerup', point);
		await tick();
		animation.cancel();

		expect(order().first).toEqual(['b', 'c', 'a', 'd']);
	});

	it('finds the target at the place of an item with a transform of your own', async () => {
		await render(SortableTest);

		const b = byTestId('item-b');
		const layout = b.getBoundingClientRect();
		b.style.transform = 'translateY(-100px) scale(1.5)';

		const item = byTestId('item-d');
		// Just above the middle of B: the drop lands before it.
		const point = { x: layout.left + layout.width / 2, y: layout.top + layout.height * 0.25 };
		await startDrag(item, point);
		firePointer(item, 'pointerup', point);
		await tick();

		expect(order().first).toEqual(['a', 'd', 'b', 'c']);
	});

	it('still shifts the items by the size of the item, also when it runs an animation', async () => {
		await render(SortableTest, { shifted: true });

		const item = byTestId('item-a');
		const target = byTestId('item-c').getBoundingClientRect();
		const animation = hold(item, 'translate(30px, 10px) scale(1.4)');
		await startDrag(item, lowIn(target));

		// The step is the height of the item in the layout, and the gap.
		expect(byTestId('item-b').style.getPropertyValue('--sortable-shift')).toBe(`${-STEP}px`);
		expect(byTestId('item-c').style.getPropertyValue('--sortable-shift')).toBe(`${-STEP}px`);
		firePointer(item, 'pointerup', lowIn(target));
		await tick();
		animation.cancel();
		expect(order().first).toEqual(['b', 'c', 'a', 'd']);
	});

	it('starts the overlay where the item shows, and the item offset at the pointer distance', async () => {
		await render(SortableTest, { withOverlay: true });

		const item = byTestId('item-a');
		const layout = item.getBoundingClientRect();
		const animation = hold(item, 'translateX(30px)');
		const grab = center(item);
		const point = { x: grab.x + 10, y: grab.y + 20 };
		await startDrag(item, point);

		const overlay = byTestId('overlay').getBoundingClientRect();
		expect(overlay.left).toBeCloseTo(layout.left + 30 + 10, 1);
		expect(overlay.top).toBeCloseTo(layout.top + 20, 1);
		expect(overlay.width).toBeCloseTo(layout.width, 1);
		expect(item.style.getPropertyValue('--sortable-drag-x')).toBe('10px');
		expect(item.style.getPropertyValue('--sortable-drag-y')).toBe('20px');
		firePointer(item, 'pointerup', point);
		await tick();
		animation.cancel();
	});
});
