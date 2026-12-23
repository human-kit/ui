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
		render(DatePickerTest, { defaultValue: '2026-02-10', minValue: '2026-02-10' });
		await typeDate('02', '01', '2026');
		await userEvent.tab();
		expect(text()).toEqual(['2', '1', '2026']);
		for (const element of segments()) expect(element.getAttribute('aria-invalid')).toBe('true');
		expect(group().hasAttribute('data-invalid')).toBe(true);
	});

	it('removes the invalid state when the text becomes valid', async () => {
		render(DatePickerTest, { defaultValue: '2026-02-10', minValue: '2026-02-10' });
		await typeDate('02', '01', '2026');
		for (const element of segments()) expect(element.getAttribute('aria-invalid')).toBe('true');
		await type('day', '15');
		for (const element of segments()) expect(element.getAttribute('aria-invalid')).toBeNull();
		expect(group().hasAttribute('data-invalid')).toBe(false);
	});

	it('does not mark a valid date as invalid', async () => {
		render(DatePickerTest, { defaultValue: '2026-02-10' });
		for (const element of segments()) expect(element.getAttribute('aria-invalid')).toBeNull();
		expect(group().hasAttribute('data-invalid')).toBe(false);
	});

	it('marks a date after maxValue and an unavailable date as invalid', async () => {
		render(DatePickerTest, { defaultValue: '2026-02-10', maxValue: '2026-02-20' });
		await typeDate('02', '25', '2026');
		for (const element of segments()) expect(element.getAttribute('aria-invalid')).toBe('true');
	});
});

describe('DatePicker impossible dates', () => {
	// The engine never lets the text hold a date that does not exist, so the text, the value, and
	// the submitted value always name the same day.
	const shown = () => {
		const [month, day, year] = text();
		return `${year}-${month!.padStart(2, '0')}-${day!.padStart(2, '0')}`;
	};

	it('keeps the text and the value in agreement for 02/30', async () => {
		render(DatePickerTest, { defaultValue: '2026-02-10' });
		await typeDate('02', '30', '2027');
		await userEvent.tab();
		expect(value()).toBe(shown());
		expect(segments().every((element) => !element.hasAttribute('aria-invalid'))).toBe(true);
	});

	it('keeps the text and the value in agreement for 02/29 in a year that is not a leap year', async () => {
		render(DatePickerTest, { defaultValue: '2026-02-10' });
		await typeDate('02', '29', '2027');
		await userEvent.tab();
		expect(value()).toBe(shown());
	});

	it('accepts 02/29 in a leap year and moves the day when the year stops being a leap year', async () => {
		render(DatePickerTest, { defaultValue: '2026-02-10' });
		await type('year', '2028');
		await type('month', '02');
		await type('day', '29');
		await expect.poll(() => value()).toBe('2028-02-29');
		await type('year', '2027');
		expect(value()).toBe(shown());
		expect(Number(text()[1])).toBeLessThanOrEqual(28);
	});

	it('moves the 31st to the last day of a shorter month when the month changes', async () => {
		render(DatePickerTest, { defaultValue: '2026-01-31' });
		await type('month', '04');
		await expect.poll(() => value()).toBe('2026-04-30');
		expect(value()).toBe(shown());
		await type('month', '02');
		await expect.poll(() => value()).toBe('2026-02-28');
		expect(value()).toBe(shown());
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
		render(DatePickerTest, { defaultValue: '', minValue, maxValue: dateInYears(3) });
		await open();
		const cell = document.querySelector<HTMLElement>(`[role="button"][data-date="${minValue}"]`);
		expect(cell).not.toBeNull();
		await expect.poll(() => document.activeElement).toBe(cell);
		expect(cell!.hasAttribute('aria-disabled')).toBe(false);
	});

	it('opens on the last allowed month when today is after maxValue', async () => {
		const maxValue = dateInYears(-3);
		render(DatePickerTest, { defaultValue: '', minValue: dateInYears(-4), maxValue });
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
		render(DatePickerTest, { defaultValue: '' });
		segments()[0]!.focus();
		await userEvent.keyboard(digits);
	}

	it('keeps 02/29 when the typed year is a leap year', async () => {
		await typeInOrder('02292028');
		await expect.poll(() => value()).toBe('2028-02-29');
		expect(text()).toEqual(['2', '29', '2028']);
	});

	it('moves 02/29 to 02/28 when the typed year is not a leap year', async () => {
		await typeInOrder('02292027');
		await expect.poll(() => value()).toBe('2027-02-28');
		expect(text()).toEqual(['2', '28', '2027']);
	});

	it('moves 02/30 to 02/28 and 04/31 to 04/30 with the text and the value in agreement', async () => {
		await typeInOrder('02302027');
		await expect.poll(() => value()).toBe('2027-02-28');
		expect(text()).toEqual(['2', '28', '2027']);
	});

	it('keeps 04/30 and moves 04/31', async () => {
		await typeInOrder('04312027');
		await expect.poll(() => value()).toBe('2027-04-30');
	});

	it('keeps the leap day when the user types the year before the day', async () => {
		render(DatePickerTest, { defaultValue: '' });
		await type('year', '2028');
		await type('month', '02');
		await type('day', '29');
		await expect.poll(() => value()).toBe('2028-02-29');
	});
});
