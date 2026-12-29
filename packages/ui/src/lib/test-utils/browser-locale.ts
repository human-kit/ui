/**
 * The locale of the browser for a formatter without a `locale`, in the code of this page. A test
 * cannot change the locale of its browser. Returns a function that puts the real one back.
 */
export function setBrowserLocale(locale: string) {
	// `Intl.PluralRules` is read-only in the types, not in the browser.
	const intl = Intl as unknown as Record<string, new (...args: unknown[]) => object>;
	const natives = (['NumberFormat', 'DateTimeFormat', 'PluralRules'] as const).map(
		(name) => [name, intl[name]] as const
	);
	for (const [name, real] of natives) {
		intl[name] = new Proxy(real, {
			construct: (native, [locales, options]) =>
				Reflect.construct(native, [locales ?? locale, options]),
			apply: (native, self, [locales, options]) =>
				Reflect.apply(native as never, self, [locales ?? locale, options])
		});
	}
	return () => natives.forEach(([name, real]) => (intl[name] = real));
}
