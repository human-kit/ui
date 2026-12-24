// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import CalendarViewTest from './calendar-view-test.svelte';

function years(body: string): number[] {
	return Array.from(body.matchAll(/data-year="(\d+)"/g)).map((match) => Number(match[1]));
}

describe('Calendar view, on the server', () => {
	it('writes the days and the heading trigger, and no year or month cell, by default', () => {
		const { body } = render(CalendarViewTest, { props: { defaultValue: '2026-02-10' } });
		expect(body).toContain('data-calendar-view-trigger="heading"');
		expect(body).toContain('February 2026');
		expect(body).toContain('aria-haspopup="grid"');
		expect(body).toContain('data-date="2026-02-10"');
		expect(body).not.toContain('data-year=');
		expect(body).not.toContain('data-month=');
		expect(body).not.toContain('data-view=');
	});

	it('writes the year list when the first view is the years, and no day cell', () => {
		const { body } = render(CalendarViewTest, {
			props: {
				defaultValue: '2026-02-10',
				minValue: '2000-01-01',
				maxValue: '2030-12-31',
				initialView: 'years'
			}
		});
		expect(years(body)).toHaveLength(31);
		expect(body).toContain('data-view="years"');
		expect(body).not.toContain('data-date=');
		// Exactly one tab stop, on the visible year.
		const stops = (body.match(/<div[^>]*data-year="\d+"[^>]*>/g) ?? []).filter((cell) =>
			cell.includes('tabindex="0"')
		);
		expect(stops).toHaveLength(1);
		expect(stops[0]).toContain('data-year="2026"');
	});

	it('writes the names of the months in the language of the locale', () => {
		const { body } = render(CalendarViewTest, {
			props: { defaultValue: '2026-02-10', locale: 'es-CO', initialView: 'months' }
		});
		expect(body).toContain('data-month="2026-02"');
		expect(body).toContain('aria-label="febrero de 2026"');
		expect(body).toContain('Seleccionar mes');
	});

	it('writes the same markup for the two renders of the same props', () => {
		const props = { defaultValue: '2026-02-10', initialView: 'years' as const, locale: 'de-DE' };
		expect(render(CalendarViewTest, { props }).body).toBe(render(CalendarViewTest, { props }).body);
	});
});
