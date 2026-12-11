/**
 * The text that `new Intl.NumberFormat(locale).format(value)` gives, without building the
 * formatter, when that text can only be the digits of `String(value)`; `undefined` when it
 * cannot tell.
 *
 * The first number formatter of a page costs some 25 ms, the time the engine takes to load its
 * number data, and a slider pays it at mount for the `aria-valuetext` of each thumb. Most
 * values on a page are small whole numbers in a locale that writes Latin digits, and those need
 * no formatter: below 1000 there is no group separator, and with no fraction no decimal one.
 */

// Languages whose locales all write Latin digits by default. A script subtag can change that
// (`az-Arab`), so only the scripts below are accepted with them.
const LATIN_DIGIT_LANGUAGES = new Set(
	(
		'af bg bs ca cs cy da de el en es et eu fi fil fr ga gl he hr hu hy id is it ja ka kk ko lt lv ' +
		'mk nb nl nn no pl pt ro ru sk sl sq sr sv sw th tr uk vi zh'
	).split(' ')
);
const LATIN_DIGIT_SCRIPTS = new Set(['latn', 'cyrl', 'grek', 'hans', 'hant', 'jpan', 'kore']);

// Whether a locale writes Latin digits, by locale; `undefined` is the default locale.
const latinDigits = new Map<string | undefined, boolean>();

function writesLatinDigits(locale: string | undefined): boolean {
	let known = latinDigits.get(locale);
	if (known !== undefined) return known;
	try {
		// The locale the formatter would use: the default one is read from plural rules, which
		// do not load the number data. An invalid locale throws here as it would in the formatter.
		const resolved =
			locale === undefined
				? new Intl.PluralRules().resolvedOptions().locale
				: Intl.getCanonicalLocales(locale)[0];
		const [language, script] = resolved.toLowerCase().split('-');
		known =
			// An extension (`-u-nu-arab`) can choose the digits.
			!resolved.includes('-u-') &&
			LATIN_DIGIT_LANGUAGES.has(language) &&
			(script === undefined || script.length !== 4 || LATIN_DIGIT_SCRIPTS.has(script));
	} catch {
		known = false;
	}
	latinDigits.set(locale, known);
	return known;
}

export function formatPlainInteger(value: number, locale: string | undefined): string | undefined {
	// `-0` is formatted with its sign.
	if (!Number.isInteger(value) || value < 0 || value >= 1000 || Object.is(value, -0)) {
		return undefined;
	}
	return writesLatinDigits(locale) ? String(value) : undefined;
}
