import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import DatePickerTest from './date-picker-test.svelte';

const segment = (type: 'day' | 'month' | 'year') =>
	document.querySelector<HTMLElement>(`[role="spinbutton"][data-type="${type}"]`)!;
const segments = () => Array.from(document.querySelectorAll<HTMLElement>('[role="spinbutton"]'));
const group = () => document.querySelector<HTMLElement>('.date-picker-input')!;
const text = () => segments().map((element) => element.textContent?.trim());
const value = () => document.querySelector('[data-testid="date-picker-value"]')!.textContent;

async function type(part: 'day' | 'month' | 'year', digits: string) {
	segment(part).focus();
	await userEvent.keyboard(digits);
}

// The test page pins en-US, so the order is month, day, year.
async function typeDate(month: string, day: string, year: string) {
	await type('month', month);
	await type('day', day);
	await type('year', year);
}

describe('DatePicker invalid text', () => {
	it('marks the segments and the input as invalid for a date before minValue', async () => {
		await render(DatePickerTest, { defaultValue: '2026-02-10', minValue: '2026-02-10' });
		await typeDate('02', '01', '2026');
		await userEvent.tab();
		expect(text()).toEqual(['2', '1', '2026']);
		for (const element of segments()) expect(element.getAttribute('aria-invalid')).toBe('true');
		expect(group().hasAttribute('data-invalid')).toBe(true);
	});

	it('removes the invalid state when the text becomes valid', async () => {
		await render(DatePickerTest, { defaultValue: '2026-02-10', minValue: '2026-02-10' });
		await typeDate('02', '01', '2026');
		for (const element of segments()) expect(element.getAttribute('aria-invalid')).toBe('true');
		await type('day', '15');
		for (const element of segments()) expect(element.getAttribute('aria-invalid')).toBeNull();
		expect(group().hasAttribute('data-invalid')).toBe(false);
	});

	it('does not mark a valid date as invalid', async () => {
		await render(DatePickerTest, { defaultValue: '2026-02-10' });
		for (const element of segments()) expect(element.getAttribute('aria-invalid')).toBeNull();
		expect(group().hasAttribute('data-invalid')).toBe(false);
	});

	it('marks a date after maxValue and an unavailable date as invalid', async () => {
		await render(DatePickerTest, { defaultValue: '2026-02-10', maxValue: '2026-02-20' });
		await typeDate('02', '25', '2026');
		for (const element of segments()) expect(element.getAttribute('aria-invalid')).toBe('true');
	});
});

describe('DatePicker impossible dates', () => {
	// A date that does not exist is never turned into another one: the text stays as typed, marked
	// invalid, and there is no value to submit.
	it.each([
		['02', '30', '2027'],
		['02', '29', '2027']
	])('keeps %s/%s/%s as typed, invalid and with no value', async (month, day, year) => {
		await render(DatePickerTest, { defaultValue: '2026-02-10' });
		await typeDate(month, day, year);
		await userEvent.tab();
		expect(text()).toEqual([`${Number(month)}`, day, year]);
		await expect.poll(() => value()).toBe('');
		for (const element of segments()) expect(element.getAttribute('aria-invalid')).toBe('true');
	});

	it('accepts 02/29 in a leap year and drops the value when a typed year is not one', async () => {
		await render(DatePickerTest, { defaultValue: '2026-02-10' });
		await type('year', '2028');
		await type('month', '02');
		await type('day', '29');
		await expect.poll(() => value()).toBe('2028-02-29');
		await type('year', '2027');
		await expect.poll(() => value()).toBe('');
		expect(text()).toEqual(['2', '29', '2027']);
	});

	it('drops the value and keeps the 31st when a typed month is shorter', async () => {
		await render(DatePickerTest, { defaultValue: '2026-01-31' });
		await type('month', '04');
		await expect.poll(() => value()).toBe('');
		expect(text()).toEqual(['4', '31', '2026']);
		await type('month', '05');
		await expect.poll(() => value()).toBe('2026-05-31');
	});
});

describe('DatePicker opening month', () => {
	const pad = (value: number) => String(value).padStart(2, '0');
	const dateInYears = (years: number) =>
		`${new Date().getUTCFullYear() + years}-${pad(6)}-${pad(15)}`;

	async function open() {
		const trigger = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
			(button) => button.textContent?.trim() === 'Open calendar'
		)!;
		await userEvent.click(trigger);
		await expect.poll(() => document.querySelector('[role="dialog"]')).not.toBeNull();
	}

	it('opens on the first allowed month when today is before minValue', async () => {
		const minValue = dateInYears(2);
		await render(DatePickerTest, { defaultValue: '', minValue, maxValue: dateInYears(3) });
		await open();
		const cell = document.querySelector<HTMLElement>(`[role="button"][data-date="${minValue}"]`);
		expect(cell).not.toBeNull();
		await expect.poll(() => document.activeElement).toBe(cell);
		expect(cell!.hasAttribute('aria-disabled')).toBe(false);
	});

	it('opens on the last allowed month when today is after maxValue', async () => {
		const maxValue = dateInYears(-3);
		await render(DatePickerTest, { defaultValue: '', minValue: dateInYears(-4), maxValue });
		await open();
		const cell = document.querySelector<HTMLElement>(`[role="button"][data-date="${maxValue}"]`);
		expect(cell).not.toBeNull();
		await expect.poll(() => document.activeElement).toBe(cell);
	});
});

describe('DatePicker typed in the order of the segments', () => {
	// Month, day, year typed without a pause. The year arrives last, one digit at a time, so a
	// leap day must survive the digits of the year that are still too short to say "leap".
	async function typeInOrder(digits: string) {
		await render(DatePickerTest, { defaultValue: '' });
		segments()[0]!.focus();
		await userEvent.keyboard(digits);
	}

	it('keeps 02/29 when the typed year is a leap year', async () => {
		await typeInOrder('02292028');
		await expect.poll(() => value()).toBe('2028-02-29');
		expect(text()).toEqual(['2', '29', '2028']);
	});

	it.each([
		['02292027', ['2', '29', '2027']],
		['02302027', ['2', '30', '2027']],
		['04312027', ['4', '31', '2027']]
	])('keeps %s as typed and publishes no value', async (digits, segmentsText) => {
		await typeInOrder(digits);
		expect(text()).toEqual(segmentsText);
		expect(value()).toBe('');
		for (const element of segments()) expect(element.getAttribute('aria-invalid')).toBe('true');
	});

	it('keeps the leap day when the user types the year before the day', async () => {
		await render(DatePickerTest, { defaultValue: '' });
		await type('year', '2028');
		await type('month', '02');
		await type('day', '29');
		await expect.poll(() => value()).toBe('2028-02-29');
	});
});
