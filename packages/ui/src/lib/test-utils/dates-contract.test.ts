import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import { axeViolations } from './axe.js';
import CalendarHarness from '../calendar/root/calendar-root-test.svelte';
import DatePickerHarness from '../datepicker/root/date-picker-test.svelte';
import DateRangePickerHarness from '../daterangepicker/root/date-range-picker-test.svelte';
import TimePickerHarness from '../timepicker/root/time-picker-test.svelte';

const wait = (ms = 150) => new Promise((resolve) => setTimeout(resolve, ms));
const cell = (date: string) =>
	document.querySelector<HTMLElement>(`[role="button"][data-date="${date}"]`);
const gridcell = (date: string) =>
	document.querySelector<HTMLElement>(`[role="gridcell"][data-date="${date}"]`);
const triggerByText = (label: string) =>
	[...document.querySelectorAll<HTMLElement>('button, [role="button"]')].find(
		(element) => element.textContent?.trim() === label
	);
const text = (id: string) => page.getByTestId(id).element().textContent ?? '';

describe('calendar', () => {
	it.each([
		['single', { defaultValue: '2026-02-10' }],
		['range', { selectionMode: 'range', defaultValue: { start: '2026-02-10', end: '2026-02-12' } }],
		['two months', { defaultValue: '2026-02-10', visibleMonths: 2 }],
		['outside days', { defaultValue: '2026-02-10', showOutsideDays: true }],
		['disabled', { defaultValue: '2026-02-10', disabled: true }],
		['readonly', { defaultValue: '2026-02-10', readonly: true }],
		['spanish', { defaultValue: '2026-02-10', locale: 'es-AR' }]
	] as const)('has no axe violation: %s', async (_name, props) => {
		await render(CalendarHarness, props);
		expect(await axeViolations()).toBe('');
	});

	it.each([
		['ArrowRight', '{ArrowRight}', '2026-02-11'],
		['ArrowLeft', '{ArrowLeft}', '2026-02-09'],
		['ArrowDown', '{ArrowDown}', '2026-02-17'],
		['ArrowUp', '{ArrowUp}', '2026-02-03'],
		['PageDown', '{PageDown}', '2026-03-10'],
		['PageUp', '{PageUp}', '2026-01-10'],
		['Home', '{Home}', '2026-02-01'],
		['End', '{End}', '2026-02-28']
	])('moves the focus with %s', async (_name, keys, expected) => {
		await render(CalendarHarness, { defaultValue: '2026-02-10' });
		cell('2026-02-10')!.focus();
		await userEvent.keyboard(keys);
		await expect.poll(() => document.activeElement?.getAttribute('data-date')).toBe(expected);
	});

	it('selects the focused day with Enter and with Space', async () => {
		await render(CalendarHarness, { defaultValue: '2026-02-10' });
		cell('2026-02-10')!.focus();
		await userEvent.keyboard('{ArrowRight}{Enter}');
		await expect.poll(() => gridcell('2026-02-11')?.getAttribute('data-selected')).toBe('true');
		await userEvent.keyboard('{ArrowRight} ');
		await expect.poll(() => gridcell('2026-02-12')?.getAttribute('data-selected')).toBe('true');
	});

	it.each([
		['before the minimum', { minValue: '2026-02-05' }, '2026-02-04'],
		['after the maximum', { maxValue: '2026-02-20' }, '2026-02-21'],
		[
			'an unavailable date',
			{ isDateUnavailable: (date: string) => date === '2026-02-12' },
			'2026-02-12'
		]
	])('does not select %s', async (_name, props, date) => {
		await render(CalendarHarness, { defaultValue: '2026-02-10', ...props });
		cell(date)!.click();
		await wait();
		expect(gridcell(date)?.getAttribute('data-selected')).toBeNull();
		expect(
			cell(date)?.getAttribute('aria-disabled') === 'true' ||
				gridcell(date)?.getAttribute('data-disabled') !== null ||
				gridcell(date)?.getAttribute('data-unavailable') !== null
		).toBe(true);
	});

	it.each([
		['disabled', { disabled: true }],
		['readonly', { readonly: true }]
	])('does not change the value when it is %s', async (_name, props) => {
		await render(CalendarHarness, { defaultValue: '2026-02-10', ...props });
		cell('2026-02-14')!.click();
		await wait();
		expect(gridcell('2026-02-14')?.getAttribute('data-selected')).toBeNull();
		expect(gridcell('2026-02-10')?.getAttribute('data-selected')).toBe('true');
	});

	it('moves to the next and the previous month with its buttons', async () => {
		await render(CalendarHarness, { defaultValue: '2026-02-10' });
		await page.getByRole('button', { name: 'Next' }).click();
		await expect.poll(() => cell('2026-03-15')).toBeTruthy();
		await page.getByRole('button', { name: 'Previous' }).click();
		await page.getByRole('button', { name: 'Previous' }).click();
		await expect.poll(() => cell('2026-01-15')).toBeTruthy();
	});

	it('shows two months at the same time', async () => {
		await render(CalendarHarness, { defaultValue: '2026-02-10', visibleMonths: 2 });
		expect(cell('2026-02-15')).toBeTruthy();
		expect(cell('2026-03-15')).toBeTruthy();
	});

	it.each([
		['en-US', 'February'],
		['es-AR', 'febrero'],
		['de-DE', 'Februar']
	])('writes the heading in %s', async (locale, month) => {
		await render(CalendarHarness, { defaultValue: '2026-02-10', locale });
		expect(document.body.textContent?.toLowerCase()).toContain(month.toLowerCase());
	});

	it.each([
		['the first date', '2026-02-10', '2026-02-14'],
		['the later date first', '2026-02-20', '2026-02-12']
	])('selects a range from %s', async (_name, first, second) => {
		await render(CalendarHarness, {
			selectionMode: 'range',
			defaultValue: { start: '2026-02-01', end: '2026-02-02' }
		});
		cell(first)!.click();
		cell(second)!.click();
		const [start, end] = [first, second].sort();
		await expect.poll(() => gridcell(start)?.getAttribute('data-range-start')).toBe('true');
		expect(gridcell(end)?.getAttribute('data-range-end')).toBe('true');
	});
});

describe('date picker', () => {
	const open = async (props: Record<string, unknown> = {}) => {
		const screen = await render(DatePickerHarness, props);
		await screen.getByRole('button', { name: 'Open calendar' }).click();
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();
		return screen;
	};

	it('has no axe violation closed and open', async () => {
		const screen = await render(DatePickerHarness, {});
		expect(await axeViolations()).toBe('');
		await screen.getByRole('button', { name: 'Open calendar' }).click();
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();
		expect(await axeViolations()).toBe('');
	});

	it.each([
		['disabled', { disabled: true }],
		['readonly', { readonly: true }]
	])('does not open when it is %s', async (_name, props) => {
		await render(DatePickerHarness, props);
		triggerByText('Open calendar')?.click();
		await wait(250);
		expect(document.querySelector('[role="dialog"]')).toBeNull();
	});

	it('picks a date with a click and reports it', async () => {
		await open({ defaultValue: '2026-02-10' });
		cell('2026-02-18')!.click();
		await expect.poll(() => text('date-picker-value')).toBe('2026-02-18');
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
	});

	it('closes on Escape and gives the focus back to the trigger', async () => {
		const screen = await open();
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
		await expect
			.poll(
				() =>
					document.activeElement === screen.getByRole('button', { name: 'Open calendar' }).element()
			)
			.toBe(true);
		expect(text('date-picker-open-reason')).toBe('escape-key');
	});

	it.each([
		['a date before the minimum', { minValue: '2026-02-05' }, '2026-02-04'],
		['a date after the maximum', { maxValue: '2026-02-20' }, '2026-02-21']
	])('does not pick %s', async (_name, props, date) => {
		await open({ defaultValue: '2026-02-10', ...props });
		cell(date)!.click();
		await wait();
		expect(text('date-picker-value')).toBe('');
	});

	it('types a date in the segments', async () => {
		await render(DatePickerHarness, { defaultValue: '' });
		const segment = document.querySelector<HTMLElement>('[role="spinbutton"]')!;
		segment.focus();
		await userEvent.keyboard('02142026');
		await expect.poll(() => text('date-picker-value')).toBe('2026-02-14');
	});

	it('clears a segment with Backspace', async () => {
		await render(DatePickerHarness, { defaultValue: '2026-02-10' });
		const segment = document.querySelector<HTMLElement>('[role="spinbutton"]')!;
		segment.focus();
		await userEvent.keyboard('{Backspace}');
		await expect.poll(() => text('date-picker-value')).toBe('');
	});
});

describe('date range picker', () => {
	it('has no axe violation closed and open', async () => {
		const screen = await render(DateRangePickerHarness, {});
		expect(await axeViolations()).toBe('');
		await screen.getByRole('button', { name: 'Open calendar' }).click();
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();
		expect(await axeViolations()).toBe('');
	});

	it.each([
		['disabled', { disabled: true }],
		['readonly', { readonly: true }]
	])('does not open when it is %s', async (_name, props) => {
		await render(DateRangePickerHarness, props);
		triggerByText('Open calendar')?.click();
		await wait(250);
		expect(document.querySelector('[role="dialog"]')).toBeNull();
	});

	it('picks a new range with two clicks', async () => {
		const screen = await render(DateRangePickerHarness, {});
		await screen.getByRole('button', { name: 'Open calendar' }).click();
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();
		cell('2026-02-16')!.click();
		cell('2026-02-18')!.click();
		await expect.poll(() => text('date-range-picker-value')).toBe('2026-02-16/2026-02-18');
	});

	it('closes on Escape', async () => {
		const screen = await render(DateRangePickerHarness, {});
		await screen.getByRole('button', { name: 'Open calendar' }).click();
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
	});
});

describe('time picker', () => {
	// The segments of the input are spinbuttons with a `data-type` too, thus look in the dialog.
	const wheel = (type: string) =>
		document
			.querySelector(`[role="dialog"] [data-wheel-item][data-type="${type}"]`)
			?.closest<HTMLElement>('[role="spinbutton"]') ?? null;

	it.each([
		['24 hours', { hourCycle: 24 }],
		['12 hours', { hourCycle: 12 }],
		['seconds', { granularity: 'second' }],
		['disabled', { disabled: true }],
		['readonly', { readonly: true }],
		['required', { required: true }]
	] as const)('has no axe violation: %s', async (_name, props) => {
		await render(TimePickerHarness, props);
		expect(await axeViolations()).toBe('');
	});

	it.each([
		['24 hours', 24, false],
		['12 hours', 12, true]
	] as const)('shows the day period only in %s', async (_name, hourCycle, hasPeriod) => {
		const screen = await render(TimePickerHarness, { hourCycle, defaultValue: '14:30' });
		await screen.getByRole('button', { name: 'Open time picker' }).click();
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();
		await expect.poll(() => wheel('hour')).toBeTruthy();
		expect(wheel('dayPeriod') !== null).toBe(hasPeriod);
	});

	it.each([
		['ArrowUp', '{ArrowUp}', '13:30'],
		['ArrowDown', '{ArrowDown}', '15:30']
	])('changes the hour of the wheel with %s', async (_name, keys, expected) => {
		const screen = await render(TimePickerHarness, { defaultValue: '14:30' });
		await screen.getByRole('button', { name: 'Open time picker' }).click();
		// The popover gives the focus to its first wheel in a frame of its own.
		await expect.poll(() => wheel('hour') === document.activeElement).toBe(true);
		await userEvent.keyboard(keys);
		await expect.poll(() => text('time-picker-value')).toBe(expected);
	});

	it('closes on Escape and gives the focus back to the trigger', async () => {
		const screen = await render(TimePickerHarness, {});
		const trigger = screen.getByRole('button', { name: 'Open time picker' });
		await trigger.click();
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
		await expect.poll(() => document.activeElement === trigger.element()).toBe(true);
	});

	it('types a time in the segments', async () => {
		await render(TimePickerHarness, { defaultValue: '', hourCycle: 24 });
		document.querySelector<HTMLElement>('[role="spinbutton"]')!.focus();
		await userEvent.keyboard('0945');
		await expect.poll(() => text('time-picker-value')).toBe('09:45');
	});

	it('does not open when it is disabled or readonly', async () => {
		for (const props of [{ disabled: true }, { readonly: true }]) {
			const screen = await render(TimePickerHarness, props);
			triggerByText('Open time picker')?.click();
			await wait(200);
			expect(document.querySelector('[role="dialog"]')).toBeNull();
			screen.unmount();
		}
	});
});
