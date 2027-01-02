import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import CalendarRootTest from './calendar-root-test.svelte';

const cell = (date: string) =>
	document.querySelector<HTMLElement>(`[role="button"][data-date="${date}"]`)!;
const active = () => document.activeElement as HTMLElement;
const isWeekend = (date: string) => {
	const day = new Date(`${date}T00:00:00Z`).getUTCDay();
	return day === 0 || day === 6;
};
const pad = (value: number) => String(value).padStart(2, '0');
const addYears = (years: number, month = 6, day = 15) =>
	`${new Date().getUTCFullYear() + years}-${pad(month)}-${pad(day)}`;

describe('Calendar range with unavailable days', () => {
	it('does nothing when Enter is pressed on an unavailable day', async () => {
		await render(CalendarRootTest, {
			selectionMode: 'range',
			defaultValue: { start: '2026-02-02', end: '2026-02-03' },
			isDateUnavailable: isWeekend,
			// Monday 2026-02-09 is the start; Saturday 2026-02-14 is unavailable.
			minValue: '2026-02-01',
			maxValue: '2026-02-28'
		});
		await userEvent.click(cell('2026-02-09'));
		await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}');
		await expect.poll(() => active()).toBe(cell('2026-02-13'));
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => active()).toBe(cell('2026-02-14'));

		await userEvent.keyboard('{Enter}');
		// While the range is open, a day beyond the weekend is disabled. A completed range frees it.
		expect(cell('2026-02-17').getAttribute('aria-disabled')).toBe('true');
		// The range stays open: a day that the path allows completes it.
		await userEvent.click(cell('2026-02-12'));
		expect(cell('2026-02-12').hasAttribute('data-range-end')).toBe(true);
		expect(cell('2026-02-09').hasAttribute('data-range-start')).toBe(true);
	});

	it('does nothing when Space is pressed on an unavailable day', async () => {
		await render(CalendarRootTest, {
			selectionMode: 'range',
			defaultValue: { start: '2026-02-02', end: '2026-02-03' },
			isDateUnavailable: isWeekend,
			minValue: '2026-02-01',
			maxValue: '2026-02-28'
		});
		await userEvent.click(cell('2026-02-09'));
		await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}');
		await userEvent.keyboard(' ');
		// While the range is open, a day beyond the weekend is disabled. A completed range frees it.
		expect(cell('2026-02-17').getAttribute('aria-disabled')).toBe('true');
	});

	it('still completes the range with Enter on an available day that the arrows reached', async () => {
		await render(CalendarRootTest, {
			selectionMode: 'range',
			defaultValue: { start: '2026-02-02', end: '2026-02-03' },
			isDateUnavailable: isWeekend,
			minValue: '2026-02-01',
			maxValue: '2026-02-28'
		});
		await userEvent.click(cell('2026-02-09'));
		await userEvent.keyboard('{ArrowRight}{ArrowRight}');
		await userEvent.keyboard('{Enter}');
		expect(cell('2026-02-11').hasAttribute('data-range-end')).toBe(true);
		expect(cell('2026-02-09').hasAttribute('data-range-start')).toBe(true);
	});
});

describe('Calendar opening month', () => {
	it('opens on the first allowed month when today is before minValue', async () => {
		const minValue = addYears(2);
		await render(CalendarRootTest, { minValue, maxValue: addYears(3) });
		expect(cell(minValue)).not.toBeNull();
		expect(cell(minValue).getAttribute('aria-disabled')).toBeNull();
		expect(cell(minValue).getAttribute('tabindex')).toBe('0');
	});

	it('opens on the last allowed month when today is after maxValue', async () => {
		const maxValue = addYears(-3);
		await render(CalendarRootTest, { minValue: addYears(-4), maxValue });
		expect(cell(maxValue)).not.toBeNull();
		expect(cell(maxValue).getAttribute('aria-disabled')).toBeNull();
		expect(cell(maxValue).getAttribute('tabindex')).toBe('0');
	});

	it('opens on today when today is inside the bounds', async () => {
		const today = new Date().toLocaleDateString('sv-SE');
		await render(CalendarRootTest, { minValue: addYears(-1), maxValue: addYears(1) });
		expect(cell(today).getAttribute('tabindex')).toBe('0');
	});

	it('keeps the month of a value that is outside the bounds', async () => {
		await render(CalendarRootTest, {
			defaultValue: '2020-03-10',
			minValue: addYears(1),
			maxValue: addYears(2)
		});
		expect(cell('2020-03-10')).not.toBeNull();
	});
});
