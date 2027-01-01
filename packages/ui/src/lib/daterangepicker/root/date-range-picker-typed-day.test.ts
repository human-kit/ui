import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import DateRangePickerTest from './date-range-picker-test.svelte';

type Part = 'start' | 'end';
type Kind = 'day' | 'month' | 'year';

const segment = (part: Part, kind: Kind) =>
	document.querySelector<HTMLElement>(
		`[role="spinbutton"][data-range-part="${part}"][data-type="${kind}"]`
	)!;
const value = () => document.querySelector('[data-testid="date-range-picker-value"]')!.textContent;
const texts = (part: Part) =>
	(['month', 'day', 'year'] as const).map((kind) => segment(part, kind).textContent?.trim());

// The test page pins en-US, so the order is month, day, year.
async function typeDate(part: Part, digits: string) {
	segment(part, 'month').focus();
	await userEvent.keyboard(digits);
}

describe('DateRangePicker: a day typed over another date', () => {
	it.each(['start', 'end'] as const)('keeps the %s as typed over a shorter month', async (part) => {
		await render(DateRangePickerTest, { defaultValue: { start: '2026-02-10', end: '2026-02-12' } });

		await typeDate(part, part === 'start' ? '01312026' : '03312026');

		expect(texts(part)).toEqual([part === 'start' ? '1' : '3', '31', '2026']);
		await expect
			.poll(value)
			.toBe(part === 'start' ? '2026-01-31/2026-02-12' : '2026-02-10/2026-03-31');
	});

	it.each(['start', 'end'] as const)(
		'publishes no range while the %s does not exist',
		async (part) => {
			await render(DateRangePickerTest, {
				defaultValue: { start: '2026-01-10', end: '2026-12-12' }
			});

			await typeDate(part, '11312026');

			expect(texts(part)).toEqual(['11', '31', '2026']);
			await expect.poll(value).toBe('');
			expect(segment(part, 'day').getAttribute('aria-invalid')).toBe('true');
		}
	);

	it('keeps the day when a typed month of one end is shorter', async () => {
		await render(DateRangePickerTest, { defaultValue: { start: '2026-01-31', end: '2026-05-31' } });

		segment('start', 'month').focus();
		await userEvent.keyboard('04');

		expect(texts('start')).toEqual(['4', '31', '2026']);
		await expect.poll(value).toBe('');
	});

	it('cuts the day when an arrow steps one end into a shorter month', async () => {
		await render(DateRangePickerTest, { defaultValue: { start: '2026-03-31', end: '2026-05-31' } });

		segment('start', 'month').focus();
		await userEvent.keyboard('{ArrowDown}');

		await expect.poll(value).toBe('2026-02-28/2026-05-31');
	});
});
