/** The text of a calculated value. */
import { FormulaError } from '../data/formula-functions.js';
import type { CalculatedColumn } from '../user-columns.js';

const made = new Map<string, Intl.NumberFormat>();

export function formatCalculated(
	value: unknown,
	column: Pick<CalculatedColumn, 'format' | 'decimals' | 'currency'>,
	locale: string | undefined,
	booleans: { yes: string; no: string }
): string {
	if (value === null || value === undefined) return '';
	if (value instanceof FormulaError) return value.code;
	if (value instanceof Date) return value.toLocaleDateString(locale);
	if (typeof value === 'boolean') return booleans[value ? 'yes' : 'no'];
	const format = column.format ?? 'auto';
	if (typeof value !== 'number' || format === 'text') return String(value);
	const decimals = column.decimals;
	const key = `${locale} ${format} ${decimals} ${column.currency}`;
	let found = made.get(key);
	if (!found) {
		const fixed = (digits: number | undefined) =>
			digits === undefined ? {} : { minimumFractionDigits: digits, maximumFractionDigits: digits };
		const options: Intl.NumberFormatOptions =
			format === 'number'
				? fixed(decimals ?? 2)
				: format === 'integer'
					? { maximumFractionDigits: 0 }
					: format === 'percent'
						? { style: 'percent', ...fixed(decimals ?? 1) }
						: format === 'currency'
							? { style: 'currency', currency: column.currency || 'USD', ...fixed(decimals) }
							: { maximumFractionDigits: 6 };
		try {
			found = new Intl.NumberFormat(locale, options);
		} catch {
			// A currency code or a number of decimals that the browser does not have.
			found = new Intl.NumberFormat(locale);
		}
		made.set(key, found);
	}
	return found.format(value);
}
