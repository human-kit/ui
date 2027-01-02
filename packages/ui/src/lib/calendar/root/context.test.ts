import { describe, it, expect, vi } from 'vitest';
import { createCalendarContext } from './context.svelte.js';
import { formatCalendarDate } from './date-utils.js';

describe('calendar context', () => {
	it('bounds focus search when all dates are unavailable', () => {
		const isDateUnavailable = vi.fn(() => true);
		const context = createCalendarContext({
			defaultValue: '2026-02-10',
			isDateUnavailable
		});

		const event = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true });
		context.handleCellKeydown(event, '2026-02-10');

		expect(isDateUnavailable.mock.calls.length).toBeLessThanOrEqual(371);
	});

	it('preserves the visible month when a controlled value re-syncs unchanged', () => {
		const context = createCalendarContext({ value: '2026-02-10', onChange: () => {} });

		context.goToNextPage();
		expect(formatCalendarDate(context.months[0].monthStart)).toBe('2026-03-01');

		// Parent rerender: same value, new onChange identity.
		context.sync({ value: '2026-02-10', onChange: () => {} });

		expect(formatCalendarDate(context.months[0].monthStart)).toBe('2026-03-01');
		expect(context.selectedValue).toBe('2026-02-10');
	});

	it('resets the visible month when the controlled value actually changes', () => {
		const context = createCalendarContext({ value: '2026-02-10', onChange: () => {} });

		context.goToNextPage();
		context.sync({ value: '2026-05-20', onChange: () => {} });

		expect(formatCalendarDate(context.months[0].monthStart)).toBe('2026-05-01');
		expect(context.selectedValue).toBe('2026-05-20');
	});

	it('keeps a pending range anchor when a controlled range value re-syncs unchanged', () => {
		const context = createCalendarContext({
			selectionMode: 'range',
			value: { start: '2026-02-10', end: '2026-02-12' },
			onChange: () => {}
		});

		context.selectDate('2026-02-15');
		expect(context.rangeValue).toEqual({ start: '2026-02-15' });

		// Parent rerender: structurally equal range with a new object identity.
		context.sync({
			selectionMode: 'range',
			value: { start: '2026-02-10', end: '2026-02-12' },
			onChange: () => {}
		});

		expect(context.rangeValue).toEqual({ start: '2026-02-15' });
	});

	it('clears a controlled range when value becomes null', () => {
		const context = createCalendarContext({
			selectionMode: 'range',
			value: { start: '2026-02-10', end: '2026-02-12' },
			onChange: () => {}
		});

		context.sync({ selectionMode: 'range', value: null, onChange: () => {} });

		expect(context.rangeValue).toBeUndefined();
	});

	it('walks the way from the first day of a range one time for all the days', () => {
		const context = createCalendarContext({
			selectionMode: 'range',
			defaultValue: { start: '2016-01-10', end: '2016-01-12' },
			isDateUnavailable: (date) => date === '2026-01-20'
		});
		context.selectDate('2016-01-15');
		context.showMonth(2026, 0);

		const dates = vi.spyOn(Date.prototype, 'setUTCFullYear');
		try {
			const disabled = context.months[0].weeks
				.flat()
				.filter((day) => !day.isOutsideMonth && context.isDateDisabled(day.date))
				.map((day) => day.date);
			expect(disabled[0]).toBe('2026-01-20');
			expect(disabled).toHaveLength(12);
			// Ten years have some 3,650 days. A walk for each of the 31 days makes more than 100,000 dates.
			expect(dates.mock.calls.length).toBeLessThan(20_000);
		} finally {
			dates.mockRestore();
		}
	});

	it('disables the days on the two sides of an unavailable day, also in the weeks beside', () => {
		const context = createCalendarContext({
			selectionMode: 'range',
			showOutsideDays: true,
			defaultValue: { start: '2026-02-14', end: '2026-02-15' },
			isDateUnavailable: (date) => date === '2026-02-03' || date === '2026-03-05'
		});
		context.selectDate('2026-02-10');
		const days = context.months[0].weeks.flat().map((day) => day.date);
		const enabled = days.filter((date) => !context.isDateDisabled(date));
		expect([enabled[0], enabled.at(-1)]).toEqual(['2026-02-04', '2026-03-04']);
		// A date that is not visible has its answer too.
		expect(context.isDateDisabled('2026-06-01')).toBe(true);
		expect(context.isDateDisabled('2025-12-01')).toBe(true);
	});
});
