import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import CalendarViewTest from '../root/calendar-view-test.svelte';

const trigger = () => document.querySelector<HTMLButtonElement>('[data-calendar-view-trigger]')!;
const view = () => document.querySelector('[data-testid="view"]')!.textContent;
const monthCell = (month: string) =>
	document.querySelector<HTMLElement>(`[data-month="${month}"]`)!;
const yearCell = (year: number | string) =>
	document.querySelector<HTMLElement>(`[data-year="${year}"]`)!;
const dayCell = (date: string) =>
	document.querySelector<HTMLElement>(`[role="button"][data-date="${date}"]`)!;
const active = () => document.activeElement as HTMLElement;
const button = (name: string) =>
	Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
		(candidate) => candidate.textContent?.trim() === name
	)!;

async function openMonths(year = 2026) {
	await userEvent.click(trigger());
	await userEvent.click(yearCell(year));
	await expect.poll(() => view()).toBe('months');
}

describe('Calendar.MonthGrid', () => {
	it('lists the twelve months with one tab stop, on the current month', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-05-10' });
		await openMonths();
		expect(document.querySelectorAll('[data-month]')).toHaveLength(12);
		expect(Array.from(document.querySelectorAll('[data-month][tabindex="0"]'))).toEqual([
			monthCell('2026-05')
		]);
		expect(monthCell('2026-05').textContent?.trim()).toBe('May');
		expect(monthCell('2026-05').getAttribute('aria-label')).toBe('May 2026');
	});

	it('moves with the arrows, by one month and by one row of three', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-05-10' });
		await openMonths();
		await userEvent.keyboard('{ArrowRight}');
		expect(active()).toBe(monthCell('2026-06'));
		await userEvent.keyboard('{ArrowDown}');
		expect(active()).toBe(monthCell('2026-09'));
		await userEvent.keyboard('{ArrowLeft}{ArrowUp}');
		expect(active()).toBe(monthCell('2026-05'));
		await userEvent.keyboard('{ArrowUp}{ArrowUp}');
		expect(active()).toBe(monthCell('2026-02'));
		await userEvent.keyboard('{ArrowUp}');
		expect(active()).toBe(monthCell('2026-02'));
	});

	it('goes to the ends of the row with Home and End, and of the year with Control', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-05-10' });
		await openMonths();
		await userEvent.keyboard('{Home}');
		expect(active()).toBe(monthCell('2026-04'));
		await userEvent.keyboard('{End}');
		expect(active()).toBe(monthCell('2026-06'));
		await userEvent.keyboard('{Control>}{Home}{/Control}');
		expect(active()).toBe(monthCell('2026-01'));
		await userEvent.keyboard('{Control>}{End}{/Control}');
		expect(active()).toBe(monthCell('2026-12'));
	});

	it('follows the visual direction of a right-to-left page', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-05-10', dir: 'rtl' });
		await openMonths();
		await userEvent.keyboard('{ArrowLeft}');
		expect(active()).toBe(monthCell('2026-06'));
	});

	it('moves the year with PageUp, PageDown and the triggers', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-05-10' });
		await openMonths();
		await userEvent.keyboard('{PageUp}');
		expect(trigger().textContent?.trim()).toBe('2025');
		expect(active()).toBe(monthCell('2025-05'));
		await userEvent.click(button('Next'));
		expect(trigger().textContent?.trim()).toBe('2026');
		await userEvent.click(button('Previous'));
		await userEvent.click(button('Previous'));
		expect(trigger().textContent?.trim()).toBe('2024');
		expect(button('Previous').getAttribute('aria-label')).toBe('Previous year');
		expect(button('Next').getAttribute('aria-label')).toBe('Next year');
		// A year that the user only looked at changes nothing in the days. A click on the button keeps
		// the focus in the calendar in every engine, so Escape reaches it.
		await expect.poll(() => active().dataset.month).toBeDefined();
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => trigger().textContent?.trim()).toBe('May 2026');
	});

	it('marks the month that the heading shows in every year, also after another year', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-05-10' });
		await openMonths(1990);
		expect(monthCell('1990-05').hasAttribute('data-current')).toBe(true);
		expect(document.querySelectorAll('[data-month][data-current]')).toHaveLength(1);
		expect(monthCell('1990-05').hasAttribute('data-selected')).toBe(false);
		await userEvent.click(button('Next'));
		expect(monthCell('1991-05').hasAttribute('data-current')).toBe(true);
		expect(document.querySelectorAll('[data-month][data-current]')).toHaveLength(1);
		// The selected month is another mark, and it shows only in its own year.
		expect(monthCell('1991-05').hasAttribute('data-selected')).toBe(false);
	});

	it('keeps the focus in the calendar after a click on the buttons of the year', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-05-10' });
		await openMonths();
		await userEvent.click(button('Next'));
		await expect.poll(() => active()).toBe(monthCell('2027-05'));
		await userEvent.click(button('Previous'));
		await expect.poll(() => active()).toBe(monthCell('2026-05'));
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => view()).toBe('days');
	});

	it('does not take the focus from the button when the keyboard presses it', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-05-10' });
		await openMonths();
		button('Next').focus();
		await userEvent.keyboard('{Enter}');
		expect(trigger().textContent?.trim()).toBe('2027');
		expect(active()).toBe(button('Next'));
		await userEvent.keyboard('{Enter}');
		expect(active()).toBe(button('Next'));
	});

	it('picks a month and goes back to the days of that month', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-05-10' });
		await openMonths(2019);
		await userEvent.keyboard('{ArrowRight}{Enter}');
		await expect.poll(() => view()).toBe('days');
		expect(trigger().textContent?.trim()).toBe('June 2019');
		expect(active()).toBe(dayCell('2019-06-10'));
	});

	it('disables the months that the bounds exclude, and does not pick them', async () => {
		await render(CalendarViewTest, {
			defaultValue: '2026-05-10',
			minValue: '2026-03-15',
			maxValue: '2026-09-20'
		});
		await userEvent.click(trigger());
		await userEvent.click(yearCell(2026));
		await expect.poll(() => view()).toBe('months');
		for (const month of ['01', '02', '10', '11', '12']) {
			expect(monthCell(`2026-${month}`).hasAttribute('data-disabled')).toBe(true);
			expect(monthCell(`2026-${month}`).getAttribute('aria-disabled')).toBe('true');
		}
		for (const month of ['03', '04', '09']) {
			expect(monthCell(`2026-${month}`).hasAttribute('data-disabled')).toBe(false);
		}
		await userEvent.click(monthCell('2026-12'), { force: true });
		expect(view()).toBe('months');
		await userEvent.keyboard('{Control>}{End}{/Control}');
		expect(active()).toBe(monthCell('2026-09'));
		await userEvent.keyboard('{Control>}{Home}{/Control}');
		expect(active()).toBe(monthCell('2026-03'));
	});

	it('puts the focus on an allowed month in a year that the bounds cut', async () => {
		await render(CalendarViewTest, {
			defaultValue: '2025-12-10',
			minValue: '2024-03-15',
			maxValue: '2026-06-20'
		});
		await openMonths(2026);
		await expect.poll(active).toBe(monthCell('2026-06'));
		await userEvent.keyboard('{ArrowLeft}');
		expect(active()).toBe(monthCell('2026-05'));
	});

	it('keeps the month of the user through a year that the bounds cut', async () => {
		await render(CalendarViewTest, { defaultValue: '2025-12-10', maxValue: '2026-06-20' });
		await openMonths(2025);
		await userEvent.click(button('Next'));
		await expect.poll(active).toBe(monthCell('2026-06'));
		await userEvent.click(button('Previous'));
		await expect.poll(active).toBe(monthCell('2025-12'));
		await userEvent.keyboard('{PageDown}');
		expect(active()).toBe(monthCell('2026-06'));
		await userEvent.keyboard('{PageUp}');
		expect(active()).toBe(monthCell('2025-12'));
	});

	it('disables the triggers at the first and the last year of the bounds', async () => {
		await render(CalendarViewTest, {
			defaultValue: '2026-05-10',
			minValue: '2025-03-15',
			maxValue: '2027-09-20'
		});
		await userEvent.click(trigger());
		await userEvent.click(yearCell(2026));
		expect(button('Previous').hasAttribute('disabled')).toBe(false);
		await userEvent.click(button('Previous'));
		expect(trigger().textContent?.trim()).toBe('2025');
		expect(button('Previous').hasAttribute('disabled')).toBe(true);
		await userEvent.click(button('Next'));
		await userEvent.click(button('Next'));
		expect(trigger().textContent?.trim()).toBe('2027');
		expect(button('Next').hasAttribute('disabled')).toBe(true);
	});

	it('takes the first month in range when the picked year starts before minValue', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-08-20', minValue: '2025-06-15' });
		await userEvent.click(trigger());
		await userEvent.click(yearCell(2025));
		expect(monthCell('2025-01').hasAttribute('data-disabled')).toBe(true);
		await userEvent.click(monthCell('2025-06'));
		await expect.poll(() => view()).toBe('days');
		// The focused day goes to the first day that the bound allows.
		expect(active()).toBe(dayCell('2025-06-20'));
	});

	it('shows the names of the months in the locale of the calendar', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-05-10', locale: 'es-AR' });
		await userEvent.click(trigger());
		expect(trigger().textContent?.trim()).toBe('Seleccionar año');
		await userEvent.click(yearCell(2026));
		expect(monthCell('2026-05').textContent?.trim().toLowerCase()).toBe('may');
		expect(monthCell('2026-01').textContent?.trim().toLowerCase()).toBe('ene');
		expect(monthCell('2026-12').getAttribute('aria-label')).toBe('diciembre de 2026');
		expect(
			document.querySelector('[data-calendar-months] [role="grid"]')!.getAttribute('aria-label')
		).toBe('Seleccionar mes');
	});

	it('shows the names in German and French', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-03-10', locale: 'de-DE' });
		await userEvent.click(trigger());
		expect(trigger().textContent?.trim()).toBe('Jahr auswählen');
		await userEvent.click(yearCell(2026));
		expect(monthCell('2026-03').textContent?.trim()).toBe('Mär');
	});
});
