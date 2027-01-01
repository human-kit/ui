import { afterEach, describe, it, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import DatePickerCalendarViewTest from './date-picker-calendar-view-test.svelte';

const opener = () =>
	Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
		(button) => button.textContent?.trim() === 'Open calendar'
	)!;
const dialog = () => document.querySelector('[role="dialog"]');
const trigger = () =>
	document.querySelector<HTMLButtonElement>('[role="dialog"] [data-calendar-view-trigger]')!;
const triggers = () =>
	Array.from(
		document.querySelectorAll<HTMLButtonElement>('[role="dialog"] [data-calendar-view-trigger]')
	);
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

async function open() {
	await userEvent.click(opener());
	await expect.poll(() => dialog()).not.toBeNull();
	await expect.poll(() => active()).toBe(dayCell('2026-02-10'));
}

describe('DatePicker with the month and year views', () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it('picks the year and the month without closing the popover or changing the value', async () => {
		await render(DatePickerCalendarViewTest);
		await open();
		await userEvent.click(trigger());
		await expect.poll(() => calendarView()).toBe('years');
		await userEvent.click(yearCell(1990));
		await expect.poll(() => calendarView()).toBe('months');
		await userEvent.click(monthCell('1990-07'));
		await expect.poll(() => calendarView()).toBe('days');
		expect(dialog()).not.toBeNull();
		expect(value()).toBe('');
		expect(trigger().textContent?.trim()).toBe('July 1990');
		await expect.poll(() => active()).toBe(dayCell('1990-07-10'));

		// A day of that month then picks the value and closes the popover as before.
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => value()).toBe('1990-07-10');
		await expect.poll(() => dialog()).toBeNull();
		await expect.poll(() => active()).toBe(opener());
	});

	it('closes the view with the first Escape and the popover with the second', async () => {
		await render(DatePickerCalendarViewTest);
		await open();
		await userEvent.click(trigger());
		await expect.poll(() => active()).toBe(yearCell(2026));
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => calendarView()).toBe('days');
		expect(dialog()).not.toBeNull();
		await expect.poll(() => active()).toBe(dayCell('2026-02-10'));

		await userEvent.keyboard('{Escape}');
		await expect.poll(() => dialog()).toBeNull();
		await expect.poll(() => active()).toBe(opener());
	});

	it('keeps the focus in the calendar after a click on the buttons of the year, so Escape works', async () => {
		await render(DatePickerCalendarViewTest);
		await open();
		await userEvent.click(trigger());
		await userEvent.click(yearCell(2026));
		await expect.poll(() => calendarView()).toBe('months');
		const next = Array.from(
			document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')
		).find((button) => button.textContent?.trim() === 'Next')!;
		await userEvent.click(next);
		await expect.poll(() => active()).toBe(monthCell('2027-02'));
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => calendarView()).toBe('days');
		expect(dialog()).not.toBeNull();
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => dialog()).toBeNull();
		await expect.poll(() => active()).toBe(opener());
	});

	it('closes from the month view in three Escape presses at most', async () => {
		await render(DatePickerCalendarViewTest);
		await open();
		await userEvent.click(trigger());
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => calendarView()).toBe('months');
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => calendarView()).toBe('days');
		expect(dialog()).not.toBeNull();
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => dialog()).toBeNull();
	});

	it('starts in the day view each time the popover opens, also after a close from the year view', async () => {
		await render(DatePickerCalendarViewTest);
		await open();
		await userEvent.click(trigger());
		await expect.poll(() => calendarView()).toBe('years');
		await userEvent.click(document.body);
		await expect.poll(() => dialog()).toBeNull();
		await userEvent.click(opener());
		await expect.poll(() => calendarView()).toBe('days');
	});

	it('limits the years and the months to the bounds of the picker', async () => {
		await render(DatePickerCalendarViewTest, { minValue: '2024-05-10', maxValue: '2027-09-20' });
		await open();
		await userEvent.click(trigger());
		const years = Array.from(document.querySelectorAll<HTMLElement>('[data-year]')).map((cell) =>
			Number(cell.dataset.year)
		);
		expect(years).toEqual([2024, 2025, 2026, 2027]);
		await userEvent.click(yearCell(2024));
		expect(monthCell('2024-04').hasAttribute('data-disabled')).toBe(true);
		expect(monthCell('2024-05').hasAttribute('data-disabled')).toBe(false);
		await userEvent.click(monthCell('2024-05'));
		await expect.poll(() => active()).toBe(dayCell('2024-05-10'));
	});

	it('reaches a birth date in a few presses with the keyboard', async () => {
		// A fixed date: the count of presses to 1990 changes with the distance from today. Only
		// `Date` is fixed, and the timers run as usual.
		vi.setSystemTime(new Date(2026, 0, 15, 12));
		const year = 2026;
		await render(DatePickerCalendarViewTest, {
			defaultValue: `${year}-01-15`,
			maxValue: `${year}-12-31`
		});
		await userEvent.click(opener());
		await expect.poll(() => dialog()).not.toBeNull();
		await expect.poll(() => active()).toBe(dayCell(`${year}-01-15`));
		let presses = 0;
		const press = async (keys: string) => {
			presses += 1;
			await userEvent.keyboard(keys);
		};
		trigger().focus();
		await press('{Enter}');
		await expect.poll(() => active().dataset.year).toBe(String(year));
		// The years go back by the rows in view: three presses reach 1990 from this year.
		while (Number(active().dataset.year) > 1990) await press('{PageUp}');
		while (Number(active().dataset.year) < 1990) await press('{ArrowRight}');
		await press('{Enter}');
		await press('{Enter}');
		await expect.poll(() => calendarView()).toBe('days');
		expect(trigger().textContent?.trim()).toMatch(/1990$/);
		expect(presses).toBeLessThanOrEqual(8);
		expect(dialog()).not.toBeNull();
	});

	it('shows the labels in the language of the locale inside the popover', async () => {
		await render(DatePickerCalendarViewTest, { locale: 'es-CO', triggers: 'split' });
		await userEvent.click(opener());
		await expect.poll(() => dialog()).not.toBeNull();
		expect(triggers().map((item) => item.getAttribute('aria-label'))).toEqual([
			'febrero, Seleccionar mes',
			'2026, Seleccionar año'
		]);
	});
});
