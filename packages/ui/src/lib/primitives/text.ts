/**
 * Normalizes a string for searching: lower case, and without the diacritics.
 *
 * Decomposing first (`NFD`) splits an accented letter into the letter plus its combining
 * mark, so stripping the marks leaves the plain letter — `Á` becomes `a`. Used by the default
 * filters of the combobox and the autocomplete, so a list can be searched the way people type.
 */
export function foldForSearch(value: string): string {
	return (
		value
			.normalize('NFD')
			// The marks and the letters, such as the `ʻ` of "Oʻahu". `^` and `´` are diacritics
			// too, and a vowel sign of Hindi is a mark but not a diacritic.
			.replace(/(?=[\p{M}\p{L}])\p{Diacritic}/gu, '')
			// A sign inside a word, as in "Paral·lel" or "O´Brien". Alone, it stays a symbol.
			// The letter before is a group: Safari before 16.4 cannot read a lookbehind.
			.replace(/(\p{L})[·´`](?=\p{L}|$)/gu, '$1')
			.toLowerCase()
	);
}
