/** A function that writes a number with `min` to `max` fraction digits. */
export function numberFormat(
	locale: string | undefined,
	min: number,
	max: number,
	style?: 'percent'
): (value: number) => string {
	const format = new Intl.NumberFormat(locale, {
		style,
		// Not all engines take more than 20 decimals, and no one counts so many zeros.
		...(max > 20
			? { notation: 'scientific', maximumSignificantDigits: 3 }
			: { minimumFractionDigits: min, maximumFractionDigits: max })
	});
	return (value) => format.format(value);
}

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
	exactFormat((digits) => numberFormat(locale, 0, digits, 'percent'), max, 1, 100, 100);
