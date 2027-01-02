import { describe, it, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import CalendarViewTest from './calendar-view-test.svelte';

const trigger = () => document.querySelector<HTMLButtonElement>('[data-calendar-view-trigger]')!;
const view = () => document.querySelector('[data-testid="view"]')!.textContent;
const yearCell = (year: number | string) =>
	document.querySelector<HTMLElement>(`[data-year="${year}"]`)!;
const monthCell = (month: string) =>
	document.querySelector<HTMLElement>(`[data-month="${month}"]`)!;
const dayCell = (date: string) =>
	document.querySelector<HTMLElement>(`[role="button"][data-date="${date}"]`)!;
const active = () => document.activeElement as HTMLElement;
const root = () => document.querySelector<HTMLElement>('[aria-label="Test calendar"]')!;
const button = (name: string) =>
	Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
		(candidate) => candidate.textContent?.trim() === name
	)!;

async function openYears() {
	await userEvent.click(trigger());
	await expect.poll(() => view()).toBe('years');
}

describe('Calendar view', () => {
	it('renders the days alone until a trigger opens another view', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-02-10' });
		expect(document.querySelector('[role="grid"][aria-label="February 2026"]')).not.toBeNull();
		expect(document.querySelector('[data-calendar-years]')).toBeNull();
		expect(document.querySelector('[data-calendar-months]')).toBeNull();
		expect(root().hasAttribute('data-view')).toBe(false);
	});

	it('names the trigger with its text and says that it opens a choice', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-02-10' });
		expect(trigger().textContent?.trim()).toBe('February 2026');
		expect(trigger().getAttribute('aria-haspopup')).toBe('grid');
		expect(trigger().getAttribute('aria-expanded')).toBe('false');
		expect(trigger().getAttribute('aria-label')).toBe('February 2026, Select year');
	});

	it('goes heading -> year -> month -> day without changing the value', async () => {
		const onChange = vi.fn();
		await render(CalendarViewTest, { defaultValue: '2026-02-10', onChange });
		await openYears();

		expect(root().getAttribute('data-view')).toBe('years');
		expect(document.querySelector('[data-calendar-grid]')).toBeNull();
		expect(trigger().getAttribute('aria-expanded')).toBe('true');
		expect(trigger().textContent?.trim()).toBe('Select year');
		// The focus lands on the current year.
		await expect.poll(() => active()).toBe(yearCell(2026));

		await userEvent.click(yearCell(1990));
		await expect.poll(() => view()).toBe('months');
		expect(trigger().textContent?.trim()).toBe('1990');
		await expect.poll(() => active()).toBe(monthCell('1990-02'));

		await userEvent.click(monthCell('1990-06'));
		await expect.poll(() => view()).toBe('days');
		expect(trigger().textContent?.trim()).toBe('June 1990');
		// Day 10 of the focused date stays when the month has it.
		await expect.poll(() => active()).toBe(dayCell('1990-06-10'));
		expect(onChange).not.toHaveBeenCalled();
		expect(dayCell('1990-06-10').getAttribute('data-selected')).toBeNull();
		expect(dayCell('1990-06-10').getAttribute('tabindex')).toBe('0');
	});

	it('marks the visible, the selected and the today year and month', async () => {
		const year = new Date().getFullYear();
		await render(CalendarViewTest, { defaultValue: '2020-03-10' });
		await openYears();
		expect(yearCell(2020).hasAttribute('data-current')).toBe(true);
		expect(yearCell(2020).hasAttribute('data-selected')).toBe(true);
		expect(yearCell(2020).getAttribute('aria-selected')).toBeNull();
		expect(yearCell(2020).closest('td')!.getAttribute('aria-selected')).toBe('true');
		expect(yearCell(year).hasAttribute('data-today')).toBe(true);
		expect(yearCell(year).getAttribute('aria-current')).toBe('date');
		expect(yearCell(2019).hasAttribute('data-current')).toBe(false);
		await userEvent.click(yearCell(2020));
		expect(monthCell('2020-03').hasAttribute('data-current')).toBe(true);
		expect(monthCell('2020-03').hasAttribute('data-selected')).toBe(true);
		expect(monthCell('2020-04').hasAttribute('data-selected')).toBe(false);
	});

	it('goes back to the days with Escape and keeps the focus in the calendar', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-02-10' });
		await openYears();
		await expect.poll(() => active()).toBe(yearCell(2026));
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => view()).toBe('days');
		await expect.poll(() => active()).toBe(dayCell('2026-02-10'));
	});

	it('goes back to the days with Escape from a month, and from the trigger', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-02-10' });
		await openYears();
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => view()).toBe('months');
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => view()).toBe('days');
		expect(document.body.contains(active())).toBe(true);
		expect(active()).toBe(dayCell('2026-02-10'));

		await openYears();
		trigger().focus();
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => view()).toBe('days');
	});

	it('clamps the focused day to the length of the month', async () => {
		await render(CalendarViewTest, { defaultValue: '2024-01-31' });
		await openYears();
		await userEvent.click(yearCell(2025));
		await userEvent.click(monthCell('2025-02'));
		await expect.poll(() => active()).toBe(dayCell('2025-02-28'));
	});

	it('keeps the leap day in a leap year and clamps it in another', async () => {
		await render(CalendarViewTest, { defaultValue: '2024-02-29' });
		await openYears();
		await userEvent.click(yearCell(2028));
		await userEvent.click(monthCell('2028-02'));
		await expect.poll(() => active()).toBe(dayCell('2028-02-29'));
		await openYears();
		await userEvent.click(yearCell(2027));
		await userEvent.click(monthCell('2027-02'));
		await expect.poll(() => active()).toBe(dayCell('2027-02-28'));
	});

	it('moves the 31st to the 30th and keeps the visible month', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-03-31' });
		await openYears();
		await userEvent.keyboard('{Enter}');
		await userEvent.click(monthCell('2026-04'));
		await expect.poll(() => active()).toBe(dayCell('2026-04-30'));
	});

	it('follows the parent when it sets the view', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-02-10' });
		(document.querySelector('[data-testid="set-years"]') as HTMLButtonElement).click();
		await expect.poll(() => root().getAttribute('data-view')).toBe('years');
		expect(document.querySelectorAll('[data-year]').length).toBeGreaterThan(100);
		expect(yearCell(2026).getAttribute('tabindex')).toBe('0');
		// The parent changes the view only: the focus stays where the user has it.
		expect(active()).toBe(document.body);
		(document.querySelector('[data-testid="set-days"]') as HTMLButtonElement).click();
		await expect.poll(() => root().hasAttribute('data-view')).toBe(false);
		expect(document.querySelector('[data-calendar-grid]')).not.toBeNull();
	});

	it('does not change the value, or the pending range, of a range calendar', async () => {
		const onChange = vi.fn();
		await render(CalendarViewTest, {
			selectionMode: 'range',
			defaultValue: { start: '2026-02-03', end: '2026-02-06' },
			onChange
		});
		dayCell('2026-02-10').click();
		await expect.poll(() => dayCell('2026-02-10').hasAttribute('data-range-start')).toBe(true);
		// The keyboard drives the rest: a pointer resting over the grid would preview an end.
		trigger().focus();
		await userEvent.keyboard('{Enter}{Enter}{Enter}');
		await expect.poll(() => view()).toBe('days');
		expect(onChange).not.toHaveBeenCalled();
		expect(dayCell('2026-02-10').hasAttribute('data-range-start')).toBe(true);
		expect(dayCell('2026-02-03').hasAttribute('data-range-start')).toBe(false);
		// The range is still pending: Escape cancels it and restores the first range.
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => dayCell('2026-02-03').hasAttribute('data-range-start')).toBe(true);
	});

	it('keeps the start of a range through the views, with the pointer on an earlier day', async () => {
		await render(CalendarViewTest, {
			selectionMode: 'range',
			defaultValue: { start: '2026-05-03', end: '2026-05-06' }
		});
		await userEvent.hover(document.body, { position: { x: 0, y: 0 } });
		await userEvent.click(dayCell('2026-05-12'));
		await userEvent.hover(dayCell('2026-05-05'));
		await expect.poll(() => dayCell('2026-05-05').hasAttribute('data-range-start')).toBe(true);
		trigger().focus();
		await userEvent.keyboard('{Enter}{Enter}{Enter}');
		await expect.poll(() => dayCell('2026-05-12')?.hasAttribute('data-range-start')).toBe(true);
		expect(dayCell('2026-05-05').hasAttribute('data-range-start')).toBe(false);
	});

	it('takes a range across the years with the view', async () => {
		const onChange = vi.fn();
		await render(CalendarViewTest, {
			selectionMode: 'range',
			defaultValue: { start: '2026-02-03', end: '2026-02-06' },
			onChange
		});
		await openYears();
		await userEvent.click(yearCell(2026));
		await userEvent.click(monthCell('2026-02'));
		dayCell('2026-02-10').click();
		await openYears();
		await userEvent.click(yearCell(2030));
		await userEvent.click(monthCell('2030-05'));
		await expect.poll(() => view()).toBe('days');
		dayCell('2030-05-10').click();
		expect(onChange).toHaveBeenCalledWith({ start: '2026-02-10', end: '2030-05-10' });
	});

	it('marks the years and months of both ends of a range as selected', async () => {
		await render(CalendarViewTest, {
			selectionMode: 'range',
			defaultValue: { start: '2020-02-03', end: '2024-06-06' }
		});
		await openYears();
		expect(yearCell(2020).hasAttribute('data-selected')).toBe(true);
		expect(yearCell(2024).hasAttribute('data-selected')).toBe(true);
		expect(yearCell(2022).hasAttribute('data-selected')).toBe(false);
	});

	it('moves the year with the triggers in the month view when several months are visible', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-05-10', visibleMonths: 3 });
		await openYears();
		await userEvent.click(yearCell(2026));
		await userEvent.click(button('Next'));
		expect(trigger().textContent?.trim()).toBe('2027');
		await userEvent.click(monthCell('2027-11'));
		await expect.poll(() => view()).toBe('days');
		expect(
			Array.from(document.querySelectorAll('[role="grid"]')).map((grid) =>
				grid.getAttribute('aria-label')
			)
		).toEqual(['November 2027', 'December 2027', 'January 2028']);
	});

	it('disables the year triggers, and the previous and next triggers, in the year view', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-05-10' });
		await openYears();
		expect(button('Previous').hasAttribute('disabled')).toBe(true);
		expect(button('Next').hasAttribute('disabled')).toBe(true);
	});

	it('does not open a view in a disabled calendar', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-05-10', disabled: true });
		expect(trigger().hasAttribute('disabled')).toBe(true);
		trigger().click();
		expect(view()).toBe('days');
	});

	// The days of the grid are the ones of the Gregorian calendar, and so is the value.
	it('names the Gregorian month, year and day in a locale that has another calendar', async () => {
		await render(CalendarViewTest, { locale: 'fa-IR', defaultValue: '2026-01-05' });
		const heading = document.querySelector<HTMLElement>('[data-calendar-view-trigger]')!;
		expect(heading.textContent?.trim()).toBe('ژانویهٔ ۲۰۲۶');
		expect(document.querySelector('table')!.getAttribute('aria-label')).toBe('ژانویهٔ ۲۰۲۶');
		const day = document.querySelector('[role="button"][data-date="2026-01-05"]')!;
		expect(day.getAttribute('aria-label')).toBe('دوشنبه ۵ ژانویهٔ ۲۰۲۶');

		await userEvent.click(heading);
		const year = document.querySelector<HTMLElement>('[data-year="2026"]')!;
		expect(year.textContent?.trim()).toBe('۲۰۲۶');
		await userEvent.click(year);
		const month = document.querySelector('[data-month="2026-01"]')!;
		expect(month.textContent?.trim()).toBe('ژانویه');
		expect(month.getAttribute('aria-label')).toBe('ژانویهٔ ۲۰۲۶');
	});

	it('keeps the year of a calendar that has the months of the grid', async () => {
		await render(CalendarViewTest, { locale: 'th-TH', defaultValue: '2026-01-05' });
		const heading = document.querySelector<HTMLElement>('[data-calendar-view-trigger]')!;
		expect(heading.textContent?.trim()).toBe('มกราคม 2569');
	});

	it('names a day of the first century with its own year', async () => {
		await render(CalendarViewTest, { defaultValue: '0026-01-05' });
		const day = document.querySelector('[role="button"][data-date="0026-01-05"]')!;
		expect(day.getAttribute('aria-label')).toBe('Monday, January 5, 26');
	});
});
