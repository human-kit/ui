import { beforeEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import CalendarTest from '../../test-utils/calendar-contract-test.svelte';

const day = (date: string) =>
	document.querySelector<HTMLElement>(`[role="button"][data-date="${date}"]`)!;

// The pointer stays where the test before this one left it.
beforeEach(() => userEvent.hover(document.body, { position: { x: 0, y: 0 } }));

async function renderRange() {
	const onChange = vi.fn();
	await render(CalendarTest, {
		selectionMode: 'range',
		defaultValue: { start: '2026-05-10', end: '2026-05-12' },
		onChange
	});
	return onChange;
}

it('ends a range on the day with the focus, although the pointer is on a different day', async () => {
	const onChange = await renderRange();
	day('2026-05-12').focus();
	await userEvent.keyboard('{Enter}{ArrowRight}{ArrowRight}');
	await userEvent.hover(day('2026-05-05'));
	await expect.poll(() => day('2026-05-05').getAttribute('data-hovered')).toBe('true');
	await userEvent.keyboard('{Enter}');
	expect(onChange.mock.calls).toEqual([[{ start: '2026-05-12', end: '2026-05-14' }]]);
});

// The new month comes under a pointer at rest.
it('ends a range on the day with the focus after a key changes the month', async () => {
	const onChange = await renderRange();
	await userEvent.hover(day('2026-05-20'));
	await expect.poll(() => day('2026-05-20').getAttribute('data-hovered')).toBe('true');
	day('2026-05-12').focus();
	await userEvent.keyboard('{Enter}{PageDown}');
	await expect.poll(() => document.activeElement).toBe(day('2026-06-12'));
	// The browser sends the enter events of the new day late.
	await new Promise((resolve) => setTimeout(resolve, 300));
	await userEvent.keyboard('{Enter}');
	expect(onChange.mock.calls).toEqual([[{ start: '2026-05-12', end: '2026-06-12' }]]);
});

it('gives the hover and the end of the range back to a pointer that moves', async () => {
	await renderRange();
	await userEvent.hover(day('2026-05-20'));
	day('2026-05-12').focus();
	await userEvent.keyboard('{Enter}{ArrowRight}');
	await expect.poll(() => day('2026-05-13').hasAttribute('data-range-end')).toBe(true);
	expect(document.querySelector('[role="button"][data-hovered]')).toBeNull();
	await userEvent.hover(day('2026-05-22'));
	await expect.poll(() => day('2026-05-22').hasAttribute('data-range-end')).toBe(true);
});
