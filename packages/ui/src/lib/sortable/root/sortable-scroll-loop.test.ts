import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { byTestId, firePointer, startDrag } from '../../test-utils/sortable.js';
import ScrollLoopTest from './sortable-scroll-loop-test.svelte';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Sample = { scroll: number; size: number; target: string | null };
type End = 'start' | 'end';

/**
 * Holds the pointer still 6px from one end of the scroller for two seconds, and samples what the
 * scroller and the target do. With a still pointer, both must settle.
 */
async function hold(
	orientation: 'vertical' | 'horizontal',
	grows: boolean,
	end: End,
	from?: number,
	options: { count?: number; spacer?: number; animated?: boolean } = {}
) {
	const horizontal = orientation === 'horizontal';
	await render(ScrollLoopTest, { orientation, grows, ...options });
	const scroller = byTestId('scroller');
	const read = () => (horizontal ? scroller.scrollLeft : scroller.scrollTop);
	const max = () =>
		horizontal
			? scroller.scrollWidth - scroller.clientWidth
			: scroller.scrollHeight - scroller.clientHeight;
	const startPosition = from ?? (end === 'end' ? max() : 0);
	if (horizontal) scroller.scrollLeft = startPosition;
	else scroller.scrollTop = startPosition;

	const rect = scroller.getBoundingClientRect();
	const tall = byTestId('list-tall').getBoundingClientRect();
	const source = byTestId('item-s1');
	// The item goes over the tall list, 6px from the end of the scroller.
	const point = horizontal
		? { x: end === 'end' ? rect.right - 6 : rect.left + 6, y: tall.top + 40 }
		: { x: tall.left + tall.width / 2, y: end === 'end' ? rect.bottom - 6 : rect.top + 6 };
	await startDrag(source, point);

	const samples: Sample[] = [];
	for (let i = 0; i < 50; i++) {
		await wait(40);
		samples.push({
			scroll: read(),
			size: horizontal ? scroller.scrollWidth : scroller.scrollHeight,
			target: byTestId('list-tall').hasAttribute('data-drop-target')
				? 'tall'
				: byTestId('list-short').hasAttribute('data-drop-target')
					? 'short'
					: null
		});
	}
	firePointer(source, 'pointerup', point);
	return { samples, startPosition };
}

function changes(samples: Sample[], key: keyof Sample): number {
	let count = 0;
	for (let i = 1; i < samples.length; i++) if (samples[i][key] !== samples[i - 1][key]) count++;
	return count;
}

describe('Sortable autoscroll at an end of a scroller', () => {
	for (const orientation of ['vertical', 'horizontal'] as const) {
		for (const grows of [true, false]) {
			for (const end of ['start', 'end'] as const) {
				it(`settles with a still pointer (${orientation}, ${end}, the list grows: ${grows})`, async () => {
					const { samples } = await hold(orientation, grows, end);
					// After the first half second, nothing changes for the rest of the two seconds.
					const settled = samples.slice(13);
					expect(changes(settled, 'scroll')).toBe(0);
					expect(changes(settled, 'size')).toBe(0);
					expect(changes(settled, 'target')).toBe(0);
					expect(settled[0].target).toBe('tall');
				});
			}
		}
	}

	it('keeps the scroller at the start when the pointer is at the start edge', async () => {
		const { samples } = await hold('vertical', true, 'start');
		expect(samples.at(-1)!.scroll).toBe(0);
	});

	it.each([true, false])(
		'scrolls from the middle to the end of the list, and stays there (the list grows: %s)',
		async (grows) => {
			const { samples } = await hold('vertical', grows, 'end', 100);
			const last = samples.at(-1)!;
			// The end of the list as it was at the pick-up: 584px of content in 300px.
			expect(last.scroll).toBeGreaterThanOrEqual(284);
			// The room that the drag adds (48px) is not room to scroll to: the scroll stops when the
			// item of 40px is about to leave the list, and the scroller can go to 348 with the room.
			expect(last.scroll).toBeLessThanOrEqual(320);
			expect(changes(samples.slice(25), 'scroll')).toBe(0);
		}
	);

	it('reaches the end of a tall list whose items are few, as a windowed list', async () => {
		const { samples } = await hold('vertical', true, 'end', 1000, { count: 20, spacer: 1500 });
		const scroller = byTestId('scroller');
		const last = samples.at(-1)!;
		// The list is 1500px tall: the scroll goes to its end, less the 6px of the pointer.
		expect(last.scroll).toBeGreaterThanOrEqual(1500 - scroller.clientHeight - 2);
		expect(changes(samples.slice(25), 'scroll')).toBe(0);
		expect(changes(samples.slice(25), 'target')).toBe(0);
	});

	// A list that loads more items at its end, while the pointer waits at the end of the scroller:
	// the scroll follows the growth, as it did before, and it settles also with the padding.
	it.each([false, true])(
		'follows a list that grows by itself, and settles (the list grows with the item: %s)',
		async (grows) => {
			await render(ScrollLoopTest, { orientation: 'vertical', grows });
			const scroller = byTestId('scroller');
			scroller.scrollTop = scroller.scrollHeight - scroller.clientHeight;
			const oldEnd = scroller.scrollTop;
			const rect = scroller.getBoundingClientRect();
			const tall = byTestId('list-tall').getBoundingClientRect();
			const source = byTestId('item-s1');
			const point = { x: tall.left + tall.width / 2, y: rect.bottom - 6 };
			await startDrag(source, point);
			await wait(300);
			byTestId('load-more').click();

			const samples: number[] = [];
			for (let i = 0; i < 40; i++) {
				await wait(50);
				samples.push(scroller.scrollTop);
			}
			firePointer(source, 'pointerup', point);

			expect(samples.at(-1)!).toBeGreaterThan(oldEnd + 400);
			// It stops before the end of the scroller, with no loop, when the pointer is still.
			expect(new Set(samples.slice(-10)).size).toBe(1);
		}
	);

	// A consumer can animate the room of the drag with a transition on the padding.
	it.each(['vertical', 'horizontal'] as const)(
		'settles when the padding of the shift goes by a transition (%s)',
		async (orientation) => {
			const { samples } = await hold(orientation, true, 'end', undefined, { animated: true });
			expect(changes(samples.slice(25), 'scroll')).toBe(0);
			expect(changes(samples.slice(25), 'size')).toBe(0);
			expect(changes(samples.slice(25), 'target')).toBe(0);
		}
	);
});
