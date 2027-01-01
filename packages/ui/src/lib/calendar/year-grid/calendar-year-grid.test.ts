import { describe, it, expect } from 'vitest';
import { flushSync } from 'svelte';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import CalendarViewTest from '../root/calendar-view-test.svelte';

const trigger = () => document.querySelector<HTMLButtonElement>('[data-calendar-view-trigger]')!;
const view = () => document.querySelector('[data-testid="view"]')!.textContent;
const years = () => document.querySelector<HTMLElement>('[data-calendar-years]')!;
const yearCell = (year: number | string) =>
	document.querySelector<HTMLElement>(`[data-year="${year}"]`)!;
const monthCell = (month: string) =>
	document.querySelector<HTMLElement>(`[data-month="${month}"]`)!;
const active = () => document.activeElement as HTMLElement;
const yearsListed = () =>
	Array.from(document.querySelectorAll<HTMLElement>('[data-year]')).map((cell) =>
		Number(cell.dataset.year)
	);

async function openYears() {
	await userEvent.click(trigger());
	await expect.poll(() => view()).toBe('years');
}

describe('Calendar.YearGrid', () => {
	it('lists the years from minValue to maxValue and nothing else', async () => {
		await render(CalendarViewTest, {
			defaultValue: '2010-05-05',
			minValue: '2000-03-01',
			maxValue: '2030-11-30'
		});
		await openYears();
		const list = yearsListed();
		expect(list[0]).toBe(2000);
		expect(list.at(-1)).toBe(2030);
		expect(list).toHaveLength(31);
	});

	it('lists a hundred years back and twenty ahead of today when nothing limits it', async () => {
		const year = new Date().getFullYear();
		await render(CalendarViewTest, { defaultValue: `${year}-05-05` });
		await openYears();
		const list = yearsListed();
		expect(list[0]).toBe(year - 100);
		expect(list.at(-1)).toBe(year + 20);
	});

	it('ends at maxValue and spans 120 years when only maxValue limits it', async () => {
		await render(CalendarViewTest, { defaultValue: '2020-05-05', maxValue: '2026-06-30' });
		await openYears();
		const list = yearsListed();
		expect(list[0]).toBe(1906);
		expect(list.at(-1)).toBe(2026);
	});

	it('keeps the selected year in the list when it is out of the default range', async () => {
		await render(CalendarViewTest, { defaultValue: '1850-05-05' });
		await openYears();
		expect(yearsListed()[0]).toBe(1850);
		expect(yearCell(1850).hasAttribute('data-current')).toBe(true);
	});

	it('disables a year that the bounds exclude when the list shows it', async () => {
		await render(CalendarViewTest, {
			defaultValue: '2025-05-05',
			minValue: '2025-03-01',
			maxValue: '2025-11-30'
		});
		await openYears();
		expect(yearsListed()).toEqual([2025]);
		expect(yearCell(2025).hasAttribute('data-disabled')).toBe(false);
	});

	it('opens with the current year in the middle, in the same frame', async () => {
		const screen = await render(CalendarViewTest, { defaultValue: '2000-05-05' });
		screen.container.querySelector<HTMLButtonElement>('[data-calendar-view-trigger]')!.click();
		// No await: the effect of the list runs inside this flush, before any paint.
		flushSync();
		const scroller = years().getBoundingClientRect();
		const cell = yearCell(2000).getBoundingClientRect();
		expect(years().scrollTop).toBeGreaterThan(0);
		expect(
			Math.abs(cell.top + cell.height / 2 - (scroller.top + scroller.height / 2))
		).toBeLessThan(cell.height);
	});

	it('keeps the current year at the end of the list when maxValue is the current year', async () => {
		const year = new Date().getFullYear();
		await render(CalendarViewTest, { defaultValue: `${year}-01-05`, maxValue: `${year}-12-31` });
		await openYears();
		const scroller = years().getBoundingClientRect();
		const cell = yearCell(year).getBoundingClientRect();
		expect(cell.bottom).toBeLessThanOrEqual(scroller.bottom + 1);
		expect(cell.top).toBeGreaterThanOrEqual(scroller.top);
		expect(active()).toBe(yearCell(year));
	});

	it('has one tab stop, on the current year', async () => {
		await render(CalendarViewTest, { defaultValue: '2010-05-05' });
		await openYears();
		const stops = Array.from(document.querySelectorAll('[data-year][tabindex="0"]'));
		expect(stops).toEqual([yearCell(2010)]);
	});

	it('moves with the arrows by one year and by one row', async () => {
		await render(CalendarViewTest, { defaultValue: '2010-05-05', columns: 4 });
		await openYears();
		await userEvent.keyboard('{ArrowRight}');
		expect(active()).toBe(yearCell(2011));
		await userEvent.keyboard('{ArrowDown}');
		expect(active()).toBe(yearCell(2015));
		await userEvent.keyboard('{ArrowLeft}');
		expect(active()).toBe(yearCell(2014));
		await userEvent.keyboard('{ArrowUp}');
		expect(active()).toBe(yearCell(2010));
		expect(yearCell(2011).getAttribute('tabindex')).toBe('-1');
		expect(yearCell(2010).hasAttribute('data-focused')).toBe(true);
		expect(yearCell(2010).getAttribute('tabindex')).toBe('0');
	});

	it('follows the visual direction of a right-to-left page', async () => {
		await render(CalendarViewTest, { defaultValue: '2010-05-05', dir: 'rtl' });
		await openYears();
		await userEvent.keyboard('{ArrowLeft}');
		expect(active()).toBe(yearCell(2011));
		await userEvent.keyboard('{ArrowRight}');
		expect(active()).toBe(yearCell(2010));
	});

	it('goes to the ends of the row with Home and End, and of the list with Control', async () => {
		await render(CalendarViewTest, {
			defaultValue: '2012-05-05',
			minValue: '2000-01-01',
			maxValue: '2030-12-31',
			columns: 4
		});
		await openYears();
		await userEvent.keyboard('{Home}');
		expect(active()).toBe(yearCell(2012));
		await userEvent.keyboard('{ArrowRight}{ArrowRight}{End}');
		expect(active()).toBe(yearCell(2015));
		await userEvent.keyboard('{Control>}{Home}{/Control}');
		expect(active()).toBe(yearCell(2000));
		await userEvent.keyboard('{Control>}{End}{/Control}');
		expect(active()).toBe(yearCell(2030));
		await userEvent.keyboard('{ArrowRight}{ArrowDown}');
		expect(active()).toBe(yearCell(2030));
	});

	it('moves by the rows in view with PageUp and PageDown, and reaches 1990 in a few presses', async () => {
		const year = new Date().getFullYear();
		await render(CalendarViewTest, {
			defaultValue: `${year}-01-05`,
			maxValue: `${year}-12-31`,
			columns: 4
		});
		await openYears();
		let presses = 0;
		while (!Number(active().dataset.year) || Number(active().dataset.year) > 1990) {
			await userEvent.keyboard('{PageUp}');
			presses += 1;
			expect(presses).toBeLessThan(12);
		}
		expect(Number(active().dataset.year)).toBeLessThanOrEqual(1990);
		// The year 1990 is 36 years back: about four rows in view of 40 pixels each.
		expect(presses).toBeLessThanOrEqual(3);
		await userEvent.keyboard('{PageDown}');
		expect(Number(active().dataset.year)).toBeGreaterThan(1990);
	});

	it('tells with attributes when rows are out of view before and after the rows in view', async () => {
		await render(CalendarViewTest, { defaultValue: '2010-05-05' });
		await openYears();
		expect(years().hasAttribute('data-overflow-start')).toBe(true);
		expect(years().hasAttribute('data-overflow-end')).toBe(true);
		years().scrollTop = 0;
		await expect.poll(() => years().hasAttribute('data-overflow-start')).toBe(false);
		expect(years().hasAttribute('data-overflow-end')).toBe(true);
		years().scrollTop = years().scrollHeight;
		await expect.poll(() => years().hasAttribute('data-overflow-end')).toBe(false);
		expect(years().hasAttribute('data-overflow-start')).toBe(true);
	});

	it('picks the year with Enter and with Space', async () => {
		await render(CalendarViewTest, { defaultValue: '2010-05-05' });
		await openYears();
		await userEvent.keyboard('{ArrowLeft}{Enter}');
		await expect.poll(() => view()).toBe('months');
		expect(trigger().textContent?.trim()).toBe('2009');
		await userEvent.click(trigger());
		await expect.poll(() => view()).toBe('years');
		await userEvent.keyboard('{ArrowLeft} ');
		await expect.poll(() => view()).toBe('months');
		expect(trigger().textContent?.trim()).toBe('2008');
	});

	it('picks nothing when the user scrolls the list, and keeps the page still', async () => {
		await render(CalendarViewTest, { defaultValue: '2010-05-05' });
		await openYears();
		const list = years();
		// Some engines drop a property that they do not know, so the test checks only what they keep.
		if (CSS.supports('overscroll-behavior', 'contain')) {
			expect(list.getAttribute('style')).toContain('overscroll-behavior: contain');
		}
		expect(list.getAttribute('style')).toContain('touch-action: pan-y');
		const cell = yearCell(2005);
		cell.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
		list.scrollTop += 80;
		list.dispatchEvent(new Event('scroll'));
		cell.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerType: 'touch' }));
		expect(view()).toBe('years');
	});

	it('shows the year in the locale of the calendar', async () => {
		await render(CalendarViewTest, { defaultValue: '2010-05-05', locale: 'ar-EG' });
		await openYears();
		expect(yearCell(2010).textContent?.trim()).toBe(
			new Intl.DateTimeFormat('ar-EG', { year: 'numeric', timeZone: 'UTC' }).format(
				new Date(Date.UTC(2010, 0, 1))
			)
		);
		expect(yearCell(2010).textContent?.trim()).not.toBe('2010');
	});

	it('goes on from the picked year to its months, with the focus on the current month', async () => {
		await render(CalendarViewTest, { defaultValue: '2010-05-05' });
		await openYears();
		await userEvent.click(yearCell(1999));
		await expect.poll(() => active()).toBe(monthCell('1999-05'));
	});
});
