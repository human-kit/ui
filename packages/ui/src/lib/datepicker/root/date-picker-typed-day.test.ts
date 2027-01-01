import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { flushSync, mount, unmount } from 'svelte';
import TypedDayTest from './date-picker-typed-day-test.svelte';

type Part = 'day' | 'month' | 'year';

const segment = (part: Part) =>
	document.querySelector<HTMLElement>(`[role="spinbutton"][data-type="${part}"]`)!;
const shown = () =>
	(['day', 'month', 'year'] as const).map((part) => segment(part).textContent!.trim()).join('/');
const value = () => document.querySelector('[data-testid="value"]')!.textContent;

const orders = { 'es-AR': ['day', 'month', 'year'], 'en-US': ['month', 'day', 'year'] } as const;

/** A date as the person types it: two digits for the day and the month, four for the year. */
type Typed = { day: number; month: number; year: number };

const two = (part: number) => String(part).padStart(2, '0');

/** The ISO date, or `''` for a day the month does not have. */
function expected({ day, month, year }: Typed): string {
	const date = new Date(Date.UTC(2000, month - 1, day));
	date.setUTCFullYear(year, month - 1, day);
	return date.getUTCMonth() === month - 1 ? `${year}-${two(month)}-${two(day)}` : '';
}

/** The digits of each segment in the order of the locale, typed with no pause. */
async function typeDate(locale: keyof typeof orders, typed: Typed) {
	const digits = { day: two(typed.day), month: two(typed.month), year: String(typed.year) };
	segment(orders[locale][0]).focus();
	await userEvent.keyboard(orders[locale].map((part) => digits[part]).join(''));
}

/** The same keys with no driver round trip, for the sweeps over a whole year of days. */
async function pressDate(locale: keyof typeof orders, typed: Typed) {
	const digits = { day: two(typed.day), month: two(typed.month), year: String(typed.year) };
	segment(orders[locale][0]).focus();
	for (const part of orders[locale]) {
		for (const key of digits[part]) {
			document.activeElement!.dispatchEvent(
				new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
			);
		}
	}
	flushSync();
}

describe('DatePicker: a day typed over another date', () => {
	it.each([
		['', 29, 2, 2024, '2024-02-29'],
		['', 31, 11, 2026, ''],
		['', 29, 2, 2025, ''],
		['2026-11-15', 31, 12, 2026, '2026-12-31'],
		['2026-02-15', 29, 3, 2026, '2026-03-29'],
		['2026-02-15', 30, 3, 2026, '2026-03-30'],
		['2026-02-15', 31, 3, 2026, '2026-03-31'],
		['2026-04-15', 31, 5, 2026, '2026-05-31'],
		['2025-02-15', 29, 2, 2028, '2028-02-29']
	])('holding "%s", keeps %i/%i/%i as typed', async (held, day, month, year, iso) => {
		await render(TypedDayTest, { locale: 'es-AR', value: held || null });

		await typeDate('es-AR', { day, month, year });

		expect(shown()).toBe(`${day}/${month}/${year}`);
		await expect.poll(value).toBe(iso);
	});

	it.each(Object.keys(orders) as (keyof typeof orders)[])(
		'keeps every day of every month as typed, over any date (%s)',
		async (locale) => {
			const wrong: string[] = [];

			for (const held of [null, '2026-11-15', '2026-02-15', '2026-02-28']) {
				for (let month = 1; month <= 12; month += 1) {
					for (let day = 1; day <= 31; day += 1) {
						// Mounted directly: the test renderer costs more than the whole case.
						const view = mount(TypedDayTest, {
							target: document.body,
							props: { locale, value: held }
						});
						flushSync();
						await pressDate(locale, { day, month, year: 2026 });

						const result = `${shown()} ${value()}`;
						const want = `${day}/${month}/2026 ${expected({ day, month, year: 2026 })}`;
						if (result !== want) wrong.push(`${held} ${day}/${month}: ${result}`);
						await unmount(view);
					}
				}
			}

			expect(wrong).toEqual([]);
		},
		600_000
	);

	it.each([
		[2000, '2000-02-29'],
		[2024, '2024-02-29'],
		[2028, '2028-02-29'],
		[1900, ''],
		[2026, ''],
		[2100, '']
	])('takes 29/02/%i only in a leap year', async (year, iso) => {
		await render(TypedDayTest, { locale: 'es-AR', value: '2026-02-15' });

		await typeDate('es-AR', { day: 29, month: 2, year });

		expect(shown()).toBe(`29/2/${year}`);
		await expect.poll(value).toBe(iso);
	});

	it('marks a date that does not exist as invalid', async () => {
		await render(TypedDayTest, { locale: 'es-AR', value: '2026-02-15' });

		await typeDate('es-AR', { day: 31, month: 11, year: 2026 });

		await expect.poll(() => segment('day').getAttribute('aria-invalid')).toBe('true');
	});

	it.each(['{Backspace}', '{Delete}'])('does not cut the day when %s erases', async (key) => {
		await render(TypedDayTest, { locale: 'es-AR', value: '2028-02-29' });

		segment('year').focus();
		await userEvent.keyboard(key);

		expect(shown()).toBe('29/2/202');
	});

	// The user watches an arrow change the date, so it keeps the draft inside the calendar.
	it.each([
		['month', '{ArrowUp}', '28/2/2026'],
		['month', '{ArrowDown}', '31/1/2026'],
		['year', '{ArrowUp}', '31/1/2027']
	] as const)('keeps a date that exists when %s gets %s', async (part, key, result) => {
		await render(TypedDayTest, { locale: 'es-AR', value: '2026-01-31' });

		segment(part).focus();
		await userEvent.keyboard(key);

		expect(shown()).toBe(result);
	});

	it('steps, not erases, when Home takes the year 1996 to the year 1', async () => {
		await render(TypedDayTest, { locale: 'es-AR', value: '1996-02-29' });

		segment('year').focus();
		await userEvent.keyboard('{Home}');

		expect(shown()).toBe('28/2/1');
	});

	it('keeps the digits a phone keyboard inserts', async () => {
		await render(TypedDayTest, { locale: 'es-AR', value: '2026-11-15' });

		for (const [part, digits] of [
			['day', '31'],
			['month', '12'],
			['year', '2026']
		] as const) {
			segment(part).focus();
			for (const data of digits) {
				segment(part).dispatchEvent(
					new InputEvent('beforeinput', {
						inputType: 'insertText',
						data,
						bubbles: true,
						cancelable: true
					})
				);
			}
		}

		await expect.poll(value).toBe('2026-12-31');
	});
});
