import { scaleBand, type BandScale } from './band.js';
import type { ScaleSettings } from './types.js';

/**
 * A band scale for the weeks of a calendar heatmap. Its categories are the weeks of `calendarDays`,
 * for example `2026-01-05`. The ticks are the first weeks of the months, with the name of the month.
 */
export function scaleWeek(
	domain: readonly [number, number],
	range: readonly [number, number],
	settings: ScaleSettings = { categories: [] }
): BandScale {
	const { categories } = settings;
	const month = (index: number) => categories[index]?.slice(0, 7);
	const starts = categories.flatMap((_, i) => (i && month(i) !== month(i - 1) ? [i] : []));
	// The first week has the name of its month when the next name leaves room for it.
	if (categories.length && (starts[0] ?? 3) >= 3) starts.unshift(0);
	return Object.assign(scaleBand(domain, range, settings), {
		ticks: () => starts,
		tickFormat(_count?: number, locale?: string) {
			const format = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' });
			return (index: number) => format.format(new Date(categories[index]));
		},
		valueFormat(_values: number[], locale?: string, options?: Intl.DateTimeFormatOptions) {
			const format = new Intl.DateTimeFormat(locale, {
				...(options ?? { dateStyle: 'medium' }),
				timeZone: 'UTC'
			});
			return (index: number | string) => {
				// The data table also asks for a week without a value, by its name.
				const week = typeof index === 'string' ? index : categories[index];
				return week ? format.format(new Date(week)) : '';
			};
		}
	});
}
