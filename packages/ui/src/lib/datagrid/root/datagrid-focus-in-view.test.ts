import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import FocusInViewTest from './datagrid-focus-in-view-test.svelte';

const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;

/** The name of the focused cell, with a mark when something covers a part of it. */
function focusedInView() {
	const active = document.activeElement as HTMLElement;
	const { left, top, right, bottom } = active.getBoundingClientRect();
	const corners = [left + 3, right - 3].flatMap((x) => [top + 3, bottom - 3].map((y) => [x, y]));
	const isClear = corners.every(([x, y]) => document.elementFromPoint(x, y) === active);
	return `${active.dataset.testid}${isClear ? '' : ' (covered)'}`;
}

describe('DataGrid cell with the focus', () => {
	it.each(['ltr', 'rtl'] as const)('is not under a pinned column (%s)', async (dir) => {
		await render(FocusInViewTest, { dir });
		const [next, previous] = dir === 'ltr' ? ['Right', 'Left'] : ['Left', 'Right'];
		await userEvent.click(get('c1-2'));
		expect(focusedInView()).toBe('c1-2');

		for (const column of [2, 3, 4, 5, 6, 7, 8, 9]) {
			await userEvent.keyboard(`{Arrow${next}}`);
			expect(focusedInView()).toBe(`c${column}-2`);
		}
		for (const column of [8, 7, 6, 5, 4, 3, 2, 1, 0]) {
			await userEvent.keyboard(`{Arrow${previous}}`);
			expect(focusedInView()).toBe(`c${column}-2`);
		}
	});

	it('is not under a header that stays on top', async () => {
		await render(FocusInViewTest);
		get('scroller').scrollTop = 30 * 30;
		await userEvent.click(get('c1-34'));

		for (let row = 33; row > 20; row -= 1) {
			await userEvent.keyboard('{ArrowUp}');
			expect(focusedInView()).toBe(`c1-${row}`);
		}
		expect(get('c1-21').style.scrollMargin).toBe('');
	});
});
