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
	// A frozen options object (the module constants of the components) skips the serialization
	// of its key: that is most of the calls, one or more per instance. Only a frozen one: a
	// `$state` proxy keeps its identity while its fields change.
	const frozen = options !== undefined && Object.isFrozen(options);
	const byLocale = frozen ? numberFormatsByOptions.get(options) : undefined;
	const known = byLocale?.get(locale);
	if (known) return known;

	const key = `${locale ?? ''}\u0000${options ? JSON.stringify(options) : ''}`;
	const formatter =
		numberFormats.get(key) ?? remember(numberFormats, key, new Intl.NumberFormat(locale, options));
	if (frozen) {
		if (byLocale) byLocale.set(locale, formatter);
		else numberFormatsByOptions.set(options, new Map([[locale, formatter]]));
	}
	return formatter;
}

const numberFormatsByOptions = new WeakMap<
	Intl.NumberFormatOptions,
	Map<string | undefined, Intl.NumberFormat>
>();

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

/**
 * The locale of a component: `locale`, or the one of the runtime when there is none or when the tag
 * is not valid. `Intl` throws for such a tag, and the tag can come from a request: `*` is a usual
 * value of `Accept-Language`. One request must not stop the page.
 */
export function resolveLocale(locale: string | undefined): string {
	try {
		if (Intl.getCanonicalLocales(locale).length) return locale!;
	} catch {
		// Not a tag.
	}
	return getSystemLocale();
}
