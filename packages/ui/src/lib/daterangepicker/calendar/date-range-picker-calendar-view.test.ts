import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import DateRangePickerCalendarViewTest from './date-range-picker-calendar-view-test.svelte';

const opener = () =>
	Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
		(button) => button.textContent?.trim() === 'Open calendar'
	)!;
const dialog = () => document.querySelector('[role="dialog"]');
const trigger = () =>
	document.querySelector<HTMLButtonElement>('[role="dialog"] [data-calendar-view-trigger]')!;
const yearCell = (year: number | string) =>
	document.querySelector<HTMLElement>(`[data-year="${year}"]`)!;
const monthCell = (month: string) =>
	document.querySelector<HTMLElement>(`[data-month="${month}"]`)!;
const dayCell = (date: string) =>
	document.querySelector<HTMLElement>(`[role="button"][data-date="${date}"]`)!;
const active = () => document.activeElement as HTMLElement;
const value = () => document.querySelector('[data-testid="value"]')!.textContent;
const calendarView = () =>
	document.querySelector('[role="dialog"] [data-view]')?.getAttribute('data-view') ?? 'days';

describe('DateRangePicker with the month and year views', () => {
	it('picks a range that spans two years and keeps the popover open until the range ends', async () => {
		await render(DateRangePickerCalendarViewTest);
		await userEvent.click(opener());
		await expect.poll(() => dialog()).not.toBeNull();
		// The popover gives its first focus late. It would take it back from the trigger.
		await expect.poll(() => dialog()!.contains(active())).toBe(true);

		dayCell('2026-02-14').click();
		await expect.poll(() => dayCell('2026-02-14').hasAttribute('data-range-start')).toBe(true);

		trigger().focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => calendarView()).toBe('years');
		await userEvent.click(yearCell(2028));
		await userEvent.click(monthCell('2028-05'));
		await expect.poll(() => calendarView()).toBe('days');
		expect(dialog()).not.toBeNull();
		expect(value()).toBe('');

		dayCell('2028-05-20').click();
		await expect.poll(() => value()).toBe('2026-02-14/2028-05-20');
		await expect.poll(() => dialog()).toBeNull();
		await expect.poll(() => active()).toBe(opener());
	});

	it('goes back with Escape in this order: the view, the pending range, the popover', async () => {
		await render(DateRangePickerCalendarViewTest);
		await userEvent.click(opener());
		await expect.poll(() => dialog()).not.toBeNull();
		await expect.poll(() => dialog()!.contains(active())).toBe(true);
		dayCell('2026-02-14').click();
		await expect.poll(() => dayCell('2026-02-14').hasAttribute('data-range-start')).toBe(true);

		trigger().focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => calendarView()).toBe('years');
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => calendarView()).toBe('days');
		expect(dialog()).not.toBeNull();
		await expect.poll(() => active()).toBe(dayCell('2026-02-14'));
		expect(dayCell('2026-02-14').hasAttribute('data-range-start')).toBe(true);

		await userEvent.keyboard('{Escape}');
		await expect.poll(() => dayCell('2026-02-10').hasAttribute('data-range-start')).toBe(true);
		expect(dialog()).not.toBeNull();

		await userEvent.keyboard('{Escape}');
		await expect.poll(() => dialog()).toBeNull();
	});

	it('opens in the day view again after a close', async () => {
		await render(DateRangePickerCalendarViewTest);
		await userEvent.click(opener());
		await expect.poll(() => dialog()).not.toBeNull();
		await expect.poll(() => dialog()!.contains(active())).toBe(true);
		await userEvent.click(trigger());
		await expect.poll(() => calendarView()).toBe('years');
		await userEvent.click(document.body);
		await expect.poll(() => dialog()).toBeNull();
		await userEvent.click(opener());
		await expect.poll(() => dialog()).not.toBeNull();
		await expect.poll(() => dialog()!.contains(active())).toBe(true);
		expect(calendarView()).toBe('days');
	});
});
