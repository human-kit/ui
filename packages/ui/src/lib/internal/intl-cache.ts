/**
 * Shared `Intl` formatters.
 *
 * Constructing an `Intl.NumberFormat` costs tens of microseconds and keeps ICU data alive, and a
 * page with a few hundred number fields or progress bars built several per instance. A formatter
 * is immutable, so instances with the same locale and options can share one.
 */

const MAX_ENTRIES = 256;
const numberFormats = new Map<string, Intl.NumberFormat>();

function remember<T>(cache: Map<string, T>, key: string, value: T): T {
	// A cap, not an LRU: distinct locale/option pairs are few in a real app, and the cap only
	// guards against options built fresh on every render with changing values.
	if (cache.size >= MAX_ENTRIES) cache.clear();
	cache.set(key, value);
	return value;
}

/**
 * A cached `new Intl.NumberFormat(locale, options)`. It throws like the constructor for options
 * the runtime rejects, and caches only formatters that it could build.
 */
export function getNumberFormat(
	locale: string | undefined,
	options?: Intl.NumberFormatOptions
): Intl.NumberFormat {
	const key = `${locale ?? ''}\u0000${options ? JSON.stringify(options) : ''}`;
	return (
		numberFormats.get(key) ?? remember(numberFormats, key, new Intl.NumberFormat(locale, options))
	);
}

const dateTimeFormats = new Map<string, Intl.DateTimeFormat>();

/** A cached `new Intl.DateTimeFormat(locale, options)`, with the same rules as `getNumberFormat`. */
export function getDateTimeFormat(
	locale: string | undefined,
	options?: Intl.DateTimeFormatOptions
): Intl.DateTimeFormat {
	const key = `${locale ?? ''}\u0000${options ? JSON.stringify(options) : ''}`;
	return (
		dateTimeFormats.get(key) ??
		remember(dateTimeFormats, key, new Intl.DateTimeFormat(locale, options))
	);
}

let systemLocale: string | undefined;

/**
 * The locale of the runtime. `Intl.DateTimeFormat().resolvedOptions()` builds a formatter on each
 * call, and the answer does not change while the page lives.
 */
export function getSystemLocale(): string {
	return (systemLocale ??= new Intl.DateTimeFormat().resolvedOptions().locale);
}
