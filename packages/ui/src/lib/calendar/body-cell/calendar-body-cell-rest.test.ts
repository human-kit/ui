import { beforeEach, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import CalendarViewTest from '../root/calendar-view-test.svelte';

const day = (date: string) =>
	document.querySelector<HTMLElement>(`[role="button"][data-date="${date}"]`)!;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// The pointer stays where the test before this one left it.
beforeEach(() => userEvent.hover(document.body, { position: { x: 0, y: 0 } }));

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

it('ends a range on the day with the focus, although the pointer is on a different day', async () => {
	const values: unknown[] = [];
	render(CalendarViewTest, {
		selectionMode: 'range',
		defaultValue: { start: '2026-05-10', end: '2026-05-12' },
		onChange: (value) => values.push(value)
	});
	day('2026-05-12').focus();
	await userEvent.keyboard('{Enter}{ArrowRight}{ArrowRight}');
	await userEvent.hover(day('2026-05-05'));
	await expect.poll(() => day('2026-05-05').getAttribute('data-hovered')).toBe('true');
	await userEvent.keyboard('{Enter}');
	expect(values).toEqual([{ start: '2026-05-12', end: '2026-05-14' }]);
});

it('keeps the start of a range through the views, with the pointer on an earlier day', async () => {
	render(CalendarViewTest, {
		selectionMode: 'range',
		defaultValue: { start: '2026-05-03', end: '2026-05-06' }
	});
	await userEvent.click(day('2026-05-12'));
	await userEvent.hover(day('2026-05-05'));
	await expect.poll(() => day('2026-05-05').hasAttribute('data-range-start')).toBe(true);
	document.querySelector<HTMLElement>('[data-calendar-view-trigger]')!.focus();
	await userEvent.keyboard('{Enter}{Enter}{Enter}');
	await expect.poll(() => day('2026-05-12')?.hasAttribute('data-range-start')).toBe(true);
	expect(day('2026-05-05').hasAttribute('data-range-start')).toBe(false);
});
