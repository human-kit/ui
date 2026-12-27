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
			// Only the marks: `^` and `´` are diacritics too, and a vowel sign of Hindi is a mark
			// but not a diacritic.
			.replace(/(?=\p{M})\p{Diacritic}/gu, '')
			.toLowerCase()
	);
}
