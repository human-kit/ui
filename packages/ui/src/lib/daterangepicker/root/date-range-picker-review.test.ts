import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import DateRangePickerTest from './date-range-picker-test.svelte';

type Part = 'start' | 'end';
type Type = 'day' | 'month' | 'year';

const segment = (part: Part, type: Type) =>
	document.querySelector<HTMLElement>(
		`[role="spinbutton"][data-range-part="${part}"][data-type="${type}"]`
	)!;
const input = (part: Part) =>
	document.querySelector<HTMLElement>(`[data-date-range-picker-input="${part}"]`)!;
const value = () => document.querySelector('[data-testid="date-range-picker-value"]')!.textContent;
const root = () => input('start').parentElement!;

async function type(part: Part, kind: Type, digits: string) {
	segment(part, kind).focus();
	await userEvent.keyboard(digits);
}

async function typeDate(part: Part, month: string, day: string, year: string) {
	await type(part, 'month', month);
	await type(part, 'day', day);
	await type(part, 'year', year);
}

const texts = (part: Part) =>
	(['month', 'day', 'year'] as const).map((kind) => segment(part, kind).textContent?.trim());

describe('DateRangePicker with an end before the start', () => {
	it('keeps the text, flags both inputs as invalid, and does not publish a swapped value', async () => {
		await render(DateRangePickerTest, { defaultValue: null });
		await typeDate('start', '03', '10', '2027');
		await typeDate('end', '03', '01', '2027');
		await userEvent.tab();

		// The texts stay as typed.
		expect(texts('start')).toEqual(['3', '10', '2027']);
		expect(texts('end')).toEqual(['3', '1', '2027']);
		// The value is not the swapped range, and the form value agrees with it.
		expect(value()).toBe('');
		expect(input('start').hasAttribute('data-invalid')).toBe(true);
		expect(input('end').hasAttribute('data-invalid')).toBe(true);
		expect(root().hasAttribute('data-invalid')).toBe(true);
		for (const part of ['start', 'end'] as const) {
			for (const kind of ['month', 'day', 'year'] as const) {
				expect(segment(part, kind).getAttribute('aria-invalid')).toBe('true');
			}
		}
	});

	it('publishes the range and clears the invalid state when the end is fixed', async () => {
		await render(DateRangePickerTest, { defaultValue: null });
		await typeDate('start', '03', '10', '2027');
		await typeDate('end', '03', '01', '2027');
		await type('end', 'day', '15');
		await expect.poll(() => value()).toBe('2027-03-10/2027-03-15');
		expect(input('start').hasAttribute('data-invalid')).toBe(false);
		expect(input('end').hasAttribute('data-invalid')).toBe(false);
		expect(segment('end', 'day').getAttribute('aria-invalid')).toBeNull();
	});

	it('clears a published range when the end is typed before the start', async () => {
		await render(DateRangePickerTest, { defaultValue: { start: '2027-03-10', end: '2027-03-20' } });
		await type('end', 'day', '01');
		await expect.poll(() => value()).toBe('');
		expect(input('end').hasAttribute('data-invalid')).toBe(true);
		await type('end', 'day', '21');
		await expect.poll(() => value()).toBe('2027-03-10/2027-03-21');
		expect(input('end').hasAttribute('data-invalid')).toBe(false);
	});

	it('accepts a range of one day', async () => {
		await render(DateRangePickerTest, { defaultValue: null });
		await typeDate('start', '03', '10', '2027');
		await typeDate('end', '03', '10', '2027');
		await expect.poll(() => value()).toBe('2027-03-10/2027-03-10');
		expect(input('end').hasAttribute('data-invalid')).toBe(false);
	});
});

describe('DateRangePicker opening month', () => {
	const dateInYears = (years: number) => `${new Date().getUTCFullYear() + years}-06-15`;

	async function open() {
		const trigger = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
			(button) => button.textContent?.trim() === 'Open calendar'
		)!;
		await userEvent.click(trigger);
		await expect.poll(() => document.querySelector('[role="dialog"]')).not.toBeNull();
	}

	it('opens on the first allowed month when today is before minValue', async () => {
		const minValue = dateInYears(2);
		await render(DateRangePickerTest, {
			defaultValue: null,
			minValue,
			maxValue: dateInYears(3)
		});
		await open();
		const cell = document.querySelector<HTMLElement>(`[role="button"][data-date="${minValue}"]`);
		expect(cell).not.toBeNull();
		await expect.poll(() => document.activeElement).toBe(cell);
		expect(cell!.hasAttribute('aria-disabled')).toBe(false);
	});
});

describe('DateRangePicker typed in the order of the segments', () => {
	it('keeps a leap day in the start and moves it in a year that is not a leap year', async () => {
		await render(DateRangePickerTest, { defaultValue: null });
		segment('start', 'month').focus();
		await userEvent.keyboard('02292028');
		expect(texts('start')).toEqual(['2', '29', '2028']);

		segment('end', 'month').focus();
		await userEvent.keyboard('03012028');
		await expect.poll(() => value()).toBe('2028-02-29/2028-03-01');
	});
});
