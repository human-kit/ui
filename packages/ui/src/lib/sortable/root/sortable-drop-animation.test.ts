import { tick } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import {
	below,
	byTestId,
	dragTo,
	firePointer,
	order,
	startDrag,
	wait
} from '../../test-utils/sortable.js';
import type { SortableRootContext } from './context.js';
import SortableTest from './sortable-test.svelte';

const ids = ['a', 'b', 'c', 'd', 'x', 'y'];

/** The animations that the root runs, with the item that each one slides. */
function motions() {
	return ids.flatMap((id) =>
		byTestId(`item-${id}`)
			.getAnimations()
			.map((animation) => ({ id, animation }))
	);
}

function translateOf(animation: Animation): string {
	const keyframes = (animation.effect as KeyframeEffect).getKeyframes();
	return String(keyframes[0].transform);
}

afterEach(() => vi.restoreAllMocks());

describe('Sortable dropAnimation', () => {
	it('does nothing by default', async () => {
		await render(SortableTest, { withOverlay: true });
		await dragTo(byTestId('item-a'), below(byTestId('item-c')));
		expect(order().first).toEqual(['b', 'c', 'a', 'd']);
		expect(motions()).toEqual([]);
	});

	it('slides the item from its drop place to its slot, and the items that jumped', async () => {
		await render(SortableTest, { dropAnimation: true, follow: true });
		const item = byTestId('item-a');
		const point = below(byTestId('item-c'));
		await startDrag(item, point);
		// Where the pointer lets the item go.
		const dropped = item.getBoundingClientRect();
		firePointer(item, 'pointerup', point);
		await tick();
		await tick();

		const running = motions();
		// Without a consumer style the other items do not move in the drag: they jump at the drop.
		expect(running.map((entry) => entry.id).sort()).toEqual(['a', 'b', 'c']);
		for (const { animation } of running) {
			expect((animation.effect as KeyframeEffect).getTiming().duration).toBe(200);
		}
		const from = running.find((entry) => entry.id === 'a')!.animation;
		const dy = Number(/, (-?[\d.]+)px\)/.exec(translateOf(from))![1]);
		// The animation starts at the drop place: the item shows there at its first frame.
		expect(dy).not.toBe(0);
		expect(byTestId('item-a').getBoundingClientRect().top).toBeCloseTo(dropped.top, 0);
	});

	it('slides the item of the drop over the items that move with it', async () => {
		await render(SortableTest, { dropAnimation: true, follow: true });
		const item = byTestId('item-a');
		const point = below(byTestId('item-c'));
		await startDrag(item, point);
		firePointer(item, 'pointerup', point);
		await tick();
		await tick();

		expect(motions().length).toBeGreaterThan(1);
		expect(getComputedStyle(byTestId('item-a')).zIndex).toBe('1');
		expect(getComputedStyle(byTestId('item-b')).zIndex).toBe('auto');
		expect(getComputedStyle(byTestId('item-c')).zIndex).toBe('auto');
		// The layer goes with the slide.
		await vi.waitFor(() => expect(getComputedStyle(byTestId('item-a')).zIndex).toBe('auto'), {
			timeout: 2000
		});
	});

	it('takes the duration and the easing of the options', async () => {
		await render(SortableTest, { dropAnimation: { duration: 90, easing: 'linear' } });
		await dragTo(byTestId('item-a'), below(byTestId('item-c')));
		const timing = (motions()[0].animation.effect as KeyframeEffect).getTiming();
		expect(timing.duration).toBe(90);
		expect(timing.easing).toBe('linear');
	});

	it('slides the items back after a cancel', async () => {
		await render(SortableTest, { dropAnimation: true, follow: true });
		const item = byTestId('item-a');
		const point = below(byTestId('item-c'));
		await startDrag(item, point);
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
		await tick();
		await tick();
		expect(order().first).toEqual(['a', 'b', 'c', 'd']);
		expect(motions().map((entry) => entry.id)).toContain('a');
	});

	it('does not animate with a reduced motion preference', async () => {
		const original = window.matchMedia.bind(window);
		vi.spyOn(window, 'matchMedia').mockImplementation((query: string) =>
			query.includes('prefers-reduced-motion')
				? ({ ...original(query), matches: true } as MediaQueryList)
				: original(query)
		);
		await render(SortableTest, { dropAnimation: true });
		await dragTo(byTestId('item-a'), below(byTestId('item-c')));
		expect(order().first).toEqual(['b', 'c', 'a', 'd']);
		expect(motions()).toEqual([]);
	});

	it('stops at once when a new drag starts', async () => {
		await render(SortableTest, { dropAnimation: { duration: 2000 } });
		await dragTo(byTestId('item-a'), below(byTestId('item-c')));
		expect(motions().length).toBeGreaterThan(0);
		const item = byTestId('item-d');
		await startDrag(item, below(byTestId('item-b')));
		expect(motions()).toEqual([]);
		firePointer(item, 'pointerup', below(byTestId('item-b')));
		await tick();
	});

	it('starts a move from where the item shows, and stops the old slide', async () => {
		let ctx: SortableRootContext | undefined;
		await render(SortableTest, {
			dropAnimation: { duration: 2000 },
			onContext: (context: SortableRootContext) => (ctx = context)
		});
		await dragTo(byTestId('item-a'), below(byTestId('item-c')));
		await wait(100);
		const first = motions().find((entry) => entry.id === 'a')!.animation;
		const shownBefore = byTestId('item-a').getBoundingClientRect().top;
		expect(ctx!.moveItem('a', { listId: 'first', index: 0 }, 'keyboard')).toBe(true);
		await tick();
		await tick();
		expect(first.playState).toBe('idle');
		const next = motions().find((entry) => entry.id === 'a')!.animation;
		expect(next).not.toBe(first);
		// The new slide starts at the place where the old one had the item.
		expect(byTestId('item-a').getBoundingClientRect().top).toBeCloseTo(shownBefore, 0);
	});

	it('animates only the items on the screen', async () => {
		const many = Array.from({ length: 300 }, (_, index) => ({
			id: `i${index}`,
			label: `Item ${index}`
		}));
		await render(SortableTest, { first: many, withSecond: false, dropAnimation: true });
		const item = byTestId('item-i0');
		const point = below(byTestId('item-i3'));
		await startDrag(item, point);
		firePointer(item, 'pointerup', point);
		await tick();
		await tick();
		const running = Array.from(
			document.querySelectorAll<HTMLElement>('[data-sortable-item]')
		).filter((node) => node.getAnimations().length > 0);
		expect(running.length).toBeGreaterThan(0);
		expect(running.length).toBeLessThanOrEqual(100);
		for (const node of running) {
			expect(node.getBoundingClientRect().top).toBeLessThan(window.innerHeight);
		}
	});

	it('keeps the item under the pointer when a drag takes it in the middle of a slide', async () => {
		await render(SortableTest, { dropAnimation: { duration: 4000 }, follow: true });
		await dragTo(byTestId('item-a'), below(byTestId('item-c')));
		await wait(60);
		const item = byTestId('item-a');
		expect(item.getAnimations().length).toBeGreaterThan(0);
		const shown = item.getBoundingClientRect();
		const start = { x: shown.left + shown.width / 2, y: shown.top + shown.height / 2 };
		firePointer(item, 'pointerdown', start);
		firePointer(item, 'pointermove', { x: start.x, y: start.y + 8 });
		await tick();
		// The slide stopped, and the item is where the finger is: the shown place plus the move.
		expect(item.getAnimations()).toEqual([]);
		const now = item.getBoundingClientRect();
		expect(now.top).toBeCloseTo(shown.top + 8, 0);
		expect(now.left).toBeCloseTo(shown.left, 0);
		firePointer(item, 'pointerup', { x: start.x, y: start.y + 8 });
		await tick();
	});

	it('starts each item where it showed, in a list that scrolls', async () => {
		const many = Array.from({ length: 300 }, (_, index) => ({
			id: `i${index}`,
			label: `Item ${index}`
		}));
		await render(SortableTest, {
			first: many,
			withSecond: false,
			dropAnimation: { duration: 4000 },
			scrollHeight: 160,
			follow: true
		});
		const item = byTestId('item-i0');
		const point = below(byTestId('item-i2'));
		await startDrag(item, point);
		const ids = ['i0', 'i1', 'i2'];
		const dropped = Object.fromEntries(
			ids.map((id) => [id, byTestId(`item-${id}`).getBoundingClientRect()])
		);
		firePointer(item, 'pointerup', point);
		await tick();
		await tick();
		for (const id of ids) {
			expect(byTestId(`item-${id}`).getBoundingClientRect().top, id).toBeCloseTo(
				dropped[id].top,
				0
			);
		}
		const running = document.querySelectorAll<HTMLElement>('[data-sortable-item]');
		expect(
			Array.from(running).filter((node) => node.getAnimations().length).length
		).toBeLessThanOrEqual(100);
	});
});
