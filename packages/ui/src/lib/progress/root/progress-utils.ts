import { getNumberFormat } from '../../internal/intl-cache.js';

export type ProgressStatus = 'progressing' | 'complete' | 'indeterminate';

/** A finite number is a value. Anything else keeps the progress indeterminate. */
export function normalizeProgressValue(value: number | null | undefined): number | null {
	return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function clampProgressValue(value: number, min: number, max: number): number {
	if (max < min) return min;
	return Math.min(max, Math.max(min, value));
}

/** The position of a value in the range, from 0 to 100. An empty range reads as 0. */
export function getProgressPercent(value: number, min: number, max: number): number {
	const span = max - min;
	if (!(span > 0)) return 0;
	const percent = ((clampProgressValue(value, min, max) - min) / span) * 100;
	return Math.min(100, Math.max(0, percent));
}

export function getProgressStatus(value: number | null, min: number, max: number): ProgressStatus {
	if (value === null) return 'indeterminate';
	return clampProgressValue(value, min, max) >= max ? 'complete' : 'progressing';
}

// Languages whose locales write a whole percentage as Latin digits with `%` right after them,
// and the regions where English writes "31 %" (with the ones near them, to be safe).
const PLAIN_PERCENT_LANGUAGES = /^(?:en|he|id|it|ja|ko|nl|pl|pt|th|vi|zh)$/i;
const SPACED_ENGLISH_REGIONS = /^(?:at|be|ch|de|dk|fi|nl|no|se|si|150)$/i;
let defaultLocale: string | undefined;

function writesPlainPercent(locale: string | undefined): boolean {
	// The default locale comes from plural rules, which do not load the number data. Only a
	// language with a script and a region of its own is taken: an extension (`-u-nu-arab`), a
	// variant or a malformed tag goes to the formatter.
	const match = /^([a-z]{2})(?:-(?:latn|hans|hant|jpan|kore))?(?:-([a-z]{2}|\d{3}))?$/i.exec(
		locale ?? (defaultLocale ??= new Intl.PluralRules().resolvedOptions().locale)
	);
	return (
		!!match &&
		PLAIN_PERCENT_LANGUAGES.test(match[1]) &&
		!(/^en$/i.test(match[1]) && SPACED_ENGLISH_REGIONS.test(match[2] ?? ''))
	);
}

/**
 * The text that the percent formatter of `locale` gives for `percent`, without building it,
 * when that text can only be the digits and `%`; `undefined` when it cannot tell.
 *
 * A bar formats its value at mount, and the first number formatter of a page costs some 25 ms:
 * the time the engine takes to load its number data. A whole percentage in a locale that writes
 * "31%" needs none.
 */
export function formatPlainPercent(
	percent: number,
	locale: string | undefined
): string | undefined {
	return Number.isInteger(percent) &&
		percent >= 0 &&
		!Object.is(percent, -0) &&
		writesPlainPercent(locale)
		? `${percent}%`
		: undefined;
}

// One object for every instance: the formatter cache finds it without serializing it.
const PERCENT_FORMAT: Intl.NumberFormatOptions = Object.freeze({ style: 'percent' });

function createFormatter(locale: string | undefined, options: Intl.NumberFormatOptions) {
	try {
		return getNumberFormat(locale, options);
	} catch {
		return getNumberFormat(undefined, options);
	}
}

/**
 * The text for a value. With `format`, it is the value in that format. Without it, it is the
 * position in the range as a percentage: `31%` for 31 of 100, and for 62 of 200.
 */
export function formatProgressValue(
	value: number | null,
	min: number,
	max: number,
	locale: string | undefined,
	format: Intl.NumberFormatOptions | undefined
): string {
	if (value === null) return '';
	if (format) return createFormatter(locale, format).format(clampProgressValue(value, min, max));
	const percent = getProgressPercent(value, min, max);
	return (
		formatPlainPercent(percent, locale) ??
		createFormatter(locale, PERCENT_FORMAT).format(percent / 100)
	);
}
