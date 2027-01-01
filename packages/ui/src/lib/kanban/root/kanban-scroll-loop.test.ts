import { expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { byTestId, firePointer, startDrag } from '../../test-utils/sortable.js';
import KanbanScrollLoopTest from './kanban-scroll-loop-test.svelte';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// A column that takes a card grows by the shift of the root. At the end of a scroller, a drag with
// a still pointer must not loop between the target and no target.
it.each([false, true])(
	'settles with a still pointer at the end of a scroller, with a growing column (padding by a transition: %s)',
	async (animated) => {
		await render(KanbanScrollLoopTest, { animated });
		const scroller = byTestId('scroller');
		scroller.scrollTop = scroller.scrollHeight - scroller.clientHeight;

		const rect = scroller.getBoundingClientRect();
		const tall = byTestId('list-tall').getBoundingClientRect();
		const source = byTestId('card-s1');
		const point = { x: tall.left + tall.width / 2, y: rect.bottom - 6 };
		await startDrag(source, point);

		const samples: string[] = [];
		for (let i = 0; i < 50; i++) {
			await wait(40);
			const over = byTestId('list-tall').hasAttribute('data-drop-target');
			samples.push(`${scroller.scrollTop}/${scroller.scrollHeight}/${over}`);
		}
		firePointer(source, 'pointerup', point);

		const settled = samples.slice(13);
		expect(new Set(settled).size).toBe(1);
		expect(settled[0].endsWith('/true')).toBe(true);
	}
);
