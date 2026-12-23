import { expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import CalendarViewTest from '../root/calendar-view-test.svelte';

const day = (date: string) =>
	document.querySelector<HTMLElement>(`[role="button"][data-date="${date}"]`)!;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// The new month comes under a pointer at rest. Its day was the end of the range, and not the day
// with the focus.
it('ends a range of the keyboard on the day with the focus, with a pointer at rest on the grid', async () => {
	const values: unknown[] = [];
	render(CalendarViewTest, {
		selectionMode: 'range',
		defaultValue: { start: '2026-05-10', end: '2026-05-12' },
		onChange: (value) => values.push(value)
	});
	await userEvent.hover(day('2026-05-20'));
	await wait(100);
	day('2026-05-12').focus();
	await userEvent.keyboard('{Enter}');
	await userEvent.keyboard('{PageDown}');
	await wait(300);
	expect(document.activeElement).toBe(day('2026-06-12'));
	await userEvent.keyboard('{Enter}');
	expect(values).toEqual([{ start: '2026-05-12', end: '2026-06-12' }]);
});
