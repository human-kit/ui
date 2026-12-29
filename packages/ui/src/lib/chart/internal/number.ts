// The locales that write a number as English does: "1,234.5" and "-1". Their separators are the
// same in each version of the locale data, thus the text of a number needs no `Intl`.
const ENGLISH = /^en(-(US|GB|CA|AU|NZ|IE))?$/;

// The locale of `Intl` without a `locale` argument. `Intl.PluralRules` gives it for almost no
// cost; a number or date formatter costs as much as the formatter that this module replaces.
let home: string | undefined;

/**
 * A function that writes a number as `Intl.NumberFormat` does with `min` to `max` fraction
 * digits. The first `Intl` formatter of a page costs tens of milliseconds, thus an English locale
 * gets its text without `Intl`. The other locales, and the numbers that need an exponent or a
 * special text, use `Intl`.
 *
 * `scaled` gives the digits to write, for a style that does not write the value itself.
 */
export function numberFormat(
	locale: string | undefined,
	min = 0,
	max = 3,
	style?: 'percent',
	scaled: (digits: string) => string = (digits) => digits
): (value: number) => string {
	let intl: Intl.NumberFormat | undefined;
	const slow = (value: number) =>
		(intl ??= new Intl.NumberFormat(locale, {
			style,
			// Not all engines take more than 20 decimals, and no one counts so many zeros.
			...(max > 20
				? { notation: 'scientific', maximumSignificantDigits: 3 }
				: { minimumFractionDigits: min, maximumFractionDigits: max })
		})).format(value);
	if (!ENGLISH.test(locale ?? (home ??= new Intl.PluralRules().resolvedOptions().locale))) {
		return slow;
	}
	return (value) => {
		// The shortest digits that give the number back, as `Intl` uses them.
		const digits = scaled(`${Math.abs(value)}`);
		let [whole, fraction = ''] = digits.split('.');
		// Not for an exponent or a number that is not finite. And not for a 5 as the last digit, in
		// the first place to drop: only there `toFixed` and `Intl` can differ.
		if (!isFinite(+digits) || digits.includes('e') || fraction.slice(max) === '5') {
			return slow(value);
		}
		if (fraction.length > max) {
			// A number has no zeros at the end, and one with a fraction is too small for an exponent.
			[whole, fraction = ''] = `${+(+digits).toFixed(max)}`.split('.');
		}
		fraction = fraction.padEnd(min, '0');
		return (
			// Also for -0, as `Intl` writes it.
			(1 / value < 0 ? '-' : '') +
			(whole.length > 3 ? whole.replace(/\B(?=(\d{3})+$)/g, ',') : whole) +
			(fraction && `.${fraction}`) +
			(style ? '%' : '')
		);
	};
}

/** The same for a percentage: 0.5 is "50%". Only the charts with parts of a whole have this code. */
export const percentFormat = (locale: string | undefined, max: number) =>
	// A product has an error in its last digit, and 15 digits leave it out.
	numberFormat(locale, 0, max, 'percent', (digits) => `${+(+digits * 100).toPrecision(15)}`);

/**
 * A function that writes one value on its own, for a name, the tooltip and the table. It has `max`
 * decimals. A value that is too small for them would read as zero, thus it has as many as it needs
 * for `figures` digits. `make` gives the format for a number of decimals.
 *
 * `largest` is the largest number near the value: a value below its rounding error is the rest of
 * a calculation, as 0.1 + 0.2 - 0.3, and reads as zero. `unit` is the size of one in the text.
 */
export function exactFormat(
	make: (max: number) => (value: number) => string,
	max: number,
	figures = max,
	largest = 0,
	unit = 1
): (value: number) => string {
	const formats: Record<number, (value: number) => string> = {};
	return (value) => {
		const size = Math.abs(value) * unit;
		// Not `-0` either.
		if (size <= largest * Number.EPSILON) value = 0;
		const digits =
			value && size < 0.1 ? Math.max(max, figures - 1 - Math.floor(Math.log10(size))) : max;
		return (formats[digits] ??= make(digits))(value);
	};
}

/** The share of a part in a whole, which is 100%. A small part does not have a share of "0%". */
export const shareFormat = (locale: string | undefined, max: number) =>
	exactFormat((digits) => percentFormat(locale, digits), max, 1, 100, 100);
