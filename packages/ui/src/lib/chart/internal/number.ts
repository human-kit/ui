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
		// The shortest digits that give the number back, as `Intl` uses them.
		const match = /^(\d+)\.?(\d*)$/.exec(String(Math.abs(value)));
		if (!match || Object.is(value, -0)) return slow(value);
		let [, whole, fraction] = match;
		if (percent) {
			whole = (whole + fraction.padEnd(2, '0').slice(0, 2)).replace(/^0+(?=\d)/, '');
			fraction = fraction.slice(2);
		}
		if (fraction.length > max) {
			// Half of the last digit goes away from zero, in decimal digits and not in binary ones.
			const length = whole.length + max;
			let digits = whole + fraction.slice(0, max);
			if (fraction[max] >= '5') digits = String(BigInt(digits) + 1n).padStart(length, '0');
			whole = digits.slice(0, digits.length - max);
			fraction = digits.slice(digits.length - max);
		}
		fraction = fraction.replace(/0+$/, '').padEnd(min, '0');
		return (
			(value < 0 ? '-' : '') +
			whole.replace(/\B(?=(\d{3})+$)/g, ',') +
			(fraction && '.' + fraction) +
			(percent ? '%' : '')
		);
	};
}
