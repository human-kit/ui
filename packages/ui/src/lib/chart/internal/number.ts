// The locales that write a number as English does: "1,234.5" and "-1". Their separators are the
// same in each version of the locale data, thus the text of a number needs no `Intl`.
const ENGLISH = /^en(-(US|GB|CA|AU|NZ|IE))?$/;

// The locale of `Intl` without a `locale` argument. `Intl.PluralRules` gives it for almost no
// cost; a number or date formatter costs as much as the formatter that this module replaces.
let home: string | undefined;

/**
 * A function that writes a number as `Intl.NumberFormat` does with `min` to `max` fraction
 * digits, and as a percentage when `percent` is true. The first `Intl` formatter of a page costs
 * tens of milliseconds, thus an English locale gets its text without `Intl`. The other locales,
 * and the numbers that need an exponent or a special text, use `Intl`.
 */
export function numberFormat(
	locale: string | undefined,
	min = 0,
	max = 3,
	percent = false
): (value: number) => string {
	let intl: Intl.NumberFormat | undefined;
	const slow = (value: number) =>
		(intl ??= new Intl.NumberFormat(locale, {
			style: percent ? 'percent' : 'decimal',
			minimumFractionDigits: min,
			maximumFractionDigits: max
		})).format(value);
	if (!ENGLISH.test(locale ?? (home ??= new Intl.PluralRules().resolvedOptions().locale))) {
		return slow;
	}
	return (value) => {
		let n = Math.abs(value);
		// The shortest digits that give the number back, as `Intl` uses them.
		let [whole, fraction = ''] = String(n).split('.');
		if (percent) {
			// A percentage moves the point in the digits: a product has an error in its last digit.
			n = +`${whole}${(fraction + '00').slice(0, 2)}.${fraction.slice(2)}`;
			[whole, fraction = ''] = String(n).split('.');
		}
		// Not for an exponent or a number that is not finite. And not for a 5 as the last digit, in
		// the first place to drop: only there `toFixed` and `Intl` can differ.
		if (/\D/.test(whole + fraction) || fraction.slice(max) === '5') return slow(value);
		// A number with a fraction is small enough: `toFixed` writes its whole part as it is.
		if (fraction.length > max) [whole, fraction = ''] = n.toFixed(max).split('.');
		return (
			// Also for -0, as `Intl` writes it.
			(1 / value < 0 ? '-' : '') +
			whole.replace(/\B(?=(\d{3})+$)/g, ',') +
			fraction
				.replace(/0+$/, '')
				.padEnd(min, '0')
				.replace(/^(?=.)/, '.') +
			(percent ? '%' : '')
		);
	};
}
